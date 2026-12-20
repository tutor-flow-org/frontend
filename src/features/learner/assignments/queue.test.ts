import { describe, expect, it } from "vitest";
import type { StudentWork } from "@/features/assignments/api/works";
import { queue, queueEntry, getStage, stageLink } from "./queue";
import { answerHint, formatError, matches, numbers, rounds } from "./russian";
const now = Date.parse("2026-12-16T12:00Z");
const at = (minutes: number) => new Date(now + minutes * 60000).toISOString();
const work: StudentWork = {
  id: "w",
  card_id: "c",
  lesson_id: null,
  title: "Тест",
  allow_late: false,
  archived: false,
  content_visible: true,
  cancelled_at: null,
  created_at: at(-60),
  opens_at: at(-20),
  due_at: at(120),
  next_test: { item_id: "test", started: true, answered: 2, total: 5 },
};
const entry = (w: StudentWork, stage: keyof ReturnType<typeof queue> = "active") =>
  queueEntry(w, stage, now, "Europe/Moscow", "2026-12-16");
describe("Работы ученика", () => {
  it("ставит ближайший доступный тест первым, сохраняет материалы и историю", () => {
    const late = { ...work, due_at: at(-5) };
    const paper = {
      ...work,
      due_at: at(50),
      next_test: { item_id: "p", started: false, answered: 0, total: 1, paper: true },
    };
    const hidden = { ...work, content_visible: false, next_test: null };
    const pending = { ...work, next_test: null, tests_submitted: 1 };
    const mixed = {
      ...work,
      due_at: null,
      tests_submitted: 2,
      tests_published: 1,
      latest_result: {
        title: "Тест",
        points: 7,
        maximum_points: 8,
        published_at: at(-10),
        comment: null,
        item_id: "r",
      },
    };
    const groups = queue(
      [work, late, paper, hidden, { ...work, cancelled_at: at(-3) }, pending, mixed],
      now,
    );
    expect(groups.active).toEqual([paper, work, mixed, late, hidden]);
    expect(groups.waiting).toEqual([pending, mixed]);
    expect(groups.graded).toEqual([mixed]);
    expect(entry(work)).toMatchObject({
      status: "Сегодня до 17:00",
      action: "Продолжить",
      info: "Ответов 2 из 5",
    });
    expect(entry(mixed, "graded")).toMatchObject({
      info: "7 из 8",
      href: expect.stringContaining("item=r"),
    });
    expect(entry(mixed, "waiting").href).not.toContain("item=");
    expect(entry(paper).info).toBe("В тетради");
    expect(entry(hidden).status).toContain("Откроется");
    expect(entry(late).status).toBe("Срок прошёл");
    expect(entry({ ...late, allow_late: true }).status).toContain("можно сдать");
    expect(entry({ ...work, archived: true }).status).toBe("В архиве");
    expect(stageLink(getStage("unknown"))).toBe("/student/tasks");
    expect(stageLink(getStage("graded"))).toContain("status=graded");
  });
  it("проверяет формат только для соответствующих заданий ЕГЭ", () => {
    for (const set of rounds)
      for (const number of numbers) {
        const q = set[number];
        expect(answerHint(number)).toBeTruthy();
        expect(
          matches(
            number,
            number === 5 ? q.key.toUpperCase() : [...q.key].reverse().join(""),
            q.key,
          ),
        ).toBe(true);
        expect(matches(number, "", q.key)).toBe(false);
      }
    expect(formatError(5, "два слова")).toBeTruthy();
    expect(formatError(4, "16")).toBeTruthy();
    expect(formatError(4, "113")).toBeTruthy();
    expect(formatError(17, "1, 2")).toBeTruthy();
    expect(formatError(null, "любой ответ")).toBe("");
    expect(answerHint(8)).toBe("");
  });
});
