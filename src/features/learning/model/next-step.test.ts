import { describe, expect, it } from "vitest";
import type { StudentWork } from "@/features/assignments/api/works";
import type { OwnLesson } from "@/features/scheduling/api/participant-schedule";
import { homeLessons, homeWorks, nextStep } from "./next-step";

const now = Date.parse("2026-12-16T20:00:00Z");
const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
const cards = [
  {
    id: "a",
    name: "Аня",
    teacherName: "Ирина",
    subject: null,
    archived: false,
    canManageSchedule: false,
  },
];
const lesson: OwnLesson = {
  id: "lesson",
  card_id: "a",
  starts_at: at(5),
  duration_minutes: 60,
  title: null,
  subject: "Русский язык",
  meeting_url: "https://example.org/class",
  version: 1,
  can_reply: false,
  group: null,
  confirmation: { state: "accepted", replied_at: null, deadline: null },
  outcome: "unrecorded",
  cancelled: false,
  participation_cancelled: false,
};
const work: StudentWork = {
  id: "w",
  card_id: "a",
  lesson_id: "lesson",
  title: "Паронимы",
  allow_late: false,
  archived: false,
  content_visible: true,
  cancelled_at: null,
  created_at: at(-10),
  opens_at: at(-10),
  due_at: at(120),
  next_test: { item_id: "test", started: true, answered: 6, total: 8 },
};
const score = {
  title: "Правила",
  points: 8,
  maximum_points: 10,
  comment: "Повтори",
  published_at: at(-1),
  item_id: "result",
};
const works = (...rows: StudentWork[]) => homeWorks(rows, cards, "Europe/Moscow", now, [lesson]);
const lessons = (change: Partial<OwnLesson> = {}) =>
  homeLessons([{ ...lesson, ...change }], cards, "Europe/Moscow", now);

describe("Главная ученика", () => {
  it("вход перекрывает начатый тест ровно за пять минут до начала и до конца урока", () => {
    const { tasks } = works(work);
    expect(nextStep(lessons({ starts_at: at(6) }), tasks).kind).toBe("task");
    expect(nextStep(lessons(), tasks).kind).toBe("lesson");
    expect(nextStep(lessons({ starts_at: at(-59) }), tasks).kind).toBe("lesson");
    expect(lessons({ starts_at: at(-60) })).toEqual([]);
    expect(lessons({ meeting_url: "javascript:void(0)" })[0]?.meetingUrl).toBeNull();
    expect(lessons({ cancelled: true })).toEqual([]);
    expect(lessons({ confirmation: { ...lesson.confirmation, state: "declined" } })).toEqual([]);
  });
  it("учитывает часовой пояс, разные тесты в работе и последний опубликованный разбор", () => {
    const { tasks, review } = works(
      {
        ...work,
        id: "new",
        due_at: at(10),
        next_test: { item_id: "first", started: false, answered: 0, total: 2 },
      },
      { ...work, tests_published: 1, tests_submitted: 1, latest_result: score },
      {
        ...work,
        id: "older",
        next_test: null,
        tests_published: 1,
        tests_submitted: 1,
        latest_result: { ...score, published_at: at(-2) },
      },
    );
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({
      subject: "Русский язык",
      description: "Сдать завтра до 01:00",
      progress: { answered: 6 },
    });
    expect(tasks[0]?.href).toContain("item=test");
    expect(review?.href).toContain("work=w");
    expect(review?.href).toContain("item=result");
    expect(nextStep([], [], review).kind).toBe("review");
  });
  it("не предлагает недоступное, не теряет позднюю сдачу и отличает проверку от материала", () => {
    expect(
      works(
        { ...work, archived: true },
        { ...work, cancelled_at: at(-1) },
        { ...work, content_visible: false },
        { ...work, due_at: at(0) },
      ).tasks,
    ).toEqual([]);
    const { tasks } = works(
      { ...work, next_test: null },
      { ...work, id: "submitted", next_test: null, tests_submitted: 1 },
      { ...work, id: "late", due_at: at(-2), allow_late: true },
    );
    expect(tasks.map((t) => t.status)).toEqual(["active", "pending", "material"]);
    expect(nextStep([], tasks.slice(1)).kind).toBe("free");
  });
});
