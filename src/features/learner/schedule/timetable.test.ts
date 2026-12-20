import { describe, expect, it } from "vitest";
import type { OwnLesson } from "@/features/scheduling/api/participant-schedule";
import type { StudentWork } from "@/features/assignments/api/works";
import {
  gridWindow,
  lessonWorks,
  selectedEntry,
  timetableEntry,
  validDay,
  workStatus,
} from "./timetable";

const now = Date.parse("2026-12-16T14:25:00Z");
const card = {
  id: "card",
  name: "Аня",
  teacherName: "Ирина",
  archived: false,
  canManageSchedule: true,
  subject: null,
};
const lesson: OwnLesson = {
  id: "first",
  card_id: card.id,
  starts_at: "2026-12-16T14:30:00Z",
  duration_minutes: 60,
  title: "Паронимы",
  subject: "Русский язык",
  meeting_url: "https://example.org/class",
  version: 2,
  can_reply: false,
  group: null,
  confirmation: { state: "accepted", replied_at: null, deadline: null },
  outcome: "unrecorded",
  cancelled: false,
  participation_cancelled: false,
};
const entry = (patch: Partial<OwnLesson> = {}, time = now) =>
  timetableEntry({ ...lesson, ...patch }, card, "Europe/Moscow", time);
const work: StudentWork = {
  id: "task",
  card_id: "card",
  lesson_id: "first",
  title: "Тест",
  allow_late: false,
  archived: false,
  content_visible: true,
  cancelled_at: null,
  created_at: lesson.starts_at,
  opens_at: lesson.starts_at,
  due_at: null,
  next_test: null,
};

describe("Расписание ученика", () => {
  it("открывает вход только в интервале от пяти минут до конца урока", () => {
    expect(entry({}, now - 1).join).toBeNull();
    expect(entry()).toMatchObject({
      join: lesson.meeting_url,
      start: "17:30",
      end: "18:30",
      topic: "Паронимы",
    });
    expect(entry({}, now + 65 * 60000).join).toBeNull();
    for (const patch of [
      { cancelled: true },
      { participation_cancelled: true },
      { meeting_url: "javascript:void(0)" },
      { confirmation: { ...lesson.confirmation, state: "declined" as const } },
    ])
      expect(entry(patch).join).toBeNull();
  });
  it("учитывает права на подтверждение и явный выбор прошедшего урока", () => {
    const past = entry({ id: "old", outcome: "held" });
    const active = entry({ can_reply: true });
    expect(selectedEntry([past, active], null)).toBe(active);
    expect(selectedEntry([past, active], past.key)).toBe(past);
    expect(active.reply).toBe(true);
    expect(
      timetableEntry(
        { ...lesson, can_reply: true },
        { ...card, canManageSchedule: false },
        "Europe/Moscow",
        now,
      ).reply,
    ).toBe(false);
  });
  it("использует только доступные работы нужного урока и подключения", () => {
    expect(
      lessonWorks(entry(), [
        work,
        { ...work, archived: true },
        { ...work, lesson_id: null },
        { ...work, card_id: "other" },
        { ...work, content_visible: false },
        { ...work, cancelled_at: lesson.starts_at },
      ]),
    ).toEqual([work]);
    expect(workStatus({ ...work, tests_submitted: 1 }, now)).toBe("Задание на проверке");
  });
  it("учитывает переход суток и заменяет сетку списком при пересечении", () => {
    const late = entry({ starts_at: "2026-12-16T20:30:00Z" });
    expect(late.range).toContain("17 декабря");
    expect(gridWindow([{ date: late.date, entries: [late] }])).toMatchObject({
      start: 20,
      hours: 4,
    });
    expect(gridWindow([{ date: late.date, entries: [entry(), entry()] }])).toBeNull();
    expect(validDay("2026-02-29")).toBeNull();
    expect(validDay("2028-02-29")).toBe("2028-02-29");
  });
});
