import { describe, it, expect } from "vitest";
import type { TeacherWork } from "../../api/works";
import { batches, progressOf } from "./issued";
const past = "2026-03-08T10:00:00Z";
const future = "2026-03-10T10:00:00Z";
const now = Date.parse("2026-03-09T10:00:00Z");
const test = {
  item_id: "test",
  title: "Уравнения",
  questions: [],
  submitted_at: null,
  published_at: null,
};
const work: TeacherWork = {
  id: "one",
  card_id: "a",
  batch_id: "batch",
  title: "Алгебра",
  created_at: past,
  opens_at: past,
  due_at: future,
  lesson_id: null,
  allow_late: false,
  cancelled_at: null,
  progress: [test],
};
const sent = { ...test, submitted_at: past };
const published = { ...sent, published_at: past };

describe("Выданные работы", () => {
  it("объединяет получателей одной выдачи, отделяет индивидуальный срок, отмену и повторную выдачу", () => {
    const second = { ...work, id: "two", card_id: "b", progress: [sent] };
    const rows = batches([
      work,
      second,
      { ...work, id: "three", due_at: null },
      { ...work, id: "four", cancelled_at: past },
      { ...work, id: "five", batch_id: "next" },
    ]);
    expect(rows).toHaveLength(4);
    expect(progressOf(rows[0]!, now)).toMatchObject({
      done: 1,
      pending: 1,
      status: "Проверить (1)",
    });
  });
  it("учитывает каждого ученика один раз, открывает именно нужный для проверки тест", () => {
    const batch = [{ ...work, progress: [published, { ...sent, item_id: "second" }, test] }];
    expect(progressOf(batch, now)).toMatchObject({ done: 0, pending: 1, review: "second" });
    expect(
      progressOf([{ ...work, progress: [{ ...published, has_unpublished_changes: true }] }], now),
    ).toMatchObject({ done: 1, pending: 1 });
    expect(progressOf([{ ...work, progress: [published] }], now)).toMatchObject({
      done: 1,
      pending: 0,
      status: "Опубликовано",
    });
    expect(progressOf([{ ...work, cancelled_at: past, progress: [sent] }], now)).toMatchObject({
      review: undefined,
      status: "Отменена",
      pending: 0,
    });
  });
  it("отличает материалы, сканы, будущие, начатые и просроченные работы", () => {
    expect(progressOf([{ ...work, progress: [] }], now)).toMatchObject({
      kind: "Материал",
      status: "Отправлено",
    });
    expect(
      progressOf([{ ...work, progress: [{ ...test, paper: true, started: true }] }], now),
    ).toMatchObject({ kind: "На бумаге", status: "В работе" });
    expect(progressOf([{ ...work, opens_at: future }], now).status).toBe("Запланировано");
    expect(progressOf([{ ...work, due_at: past }], now).status).toBe("Не сдано");
    expect(progressOf([work], now).status).toBe("Выдано");
  });
});
