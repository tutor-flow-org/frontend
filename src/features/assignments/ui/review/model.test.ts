import { describe, it, expect } from "vitest";
import {
  command,
  draftOf,
  firstIndex,
  marks,
  nextIndex,
  stageOf,
  totals,
  type Submitted,
  type Status,
} from "./model";

const item: Submitted = {
  id: "item",
  started_at: null,
  test: {
    id: "test",
    content_version: "1",
    title: "Контрольная",
    time_limit_seconds: null,
    ready: true,
    shuffle: true,
    items: ["a", "b", "c"].map((id) => ({
      id,
      answer_type: "short",
      correct_indices: [],
      options: [],
      answer_key: id === "a" ? "1,5" : null,
      criteria: null,
      explanation: null,
      source: null,
      private_note: null,
      topic: null,
      ready: true,
      points: 2,
      file_ids: [],
      text: id,
      links: [],
    })),
  },
  submission: {
    answers: { a: "1.5", b: "надел" },
    automatic_points: { a: 2 },
    submitted_at: "2026-02-01T10:00:00Z",
    question_order: ["c", "b", "a"],
  },
};
const row: Status = {
  item_id: "test",
  graded: 1,
  total: 2,
  maximum: 3,
  points: 0,
  automatic: 1,
  published: false,
  paper: false,
  submitted_at: "2026-02-01T10:00:00Z",
  title: "Работа",
};
describe("Проверка", () => {
  it("разделяет проверку, публикацию и историю", () => {
    expect(stageOf(row)).toBe("pending");
    expect(stageOf({ ...row, graded: 2 })).toBe("ready");
    expect(stageOf({ ...row, graded: 2, published: true })).toBe("published");
  });
  it("учитывает пропуски и перемешивание, оставляет ручную оценку для ответа без ключа", () => {
    const rows = marks(item, draftOf(item));
    expect(rows.map((r) => r.score)).toEqual([0, undefined, 2]);
    expect(firstIndex(rows, null)).toBe(1);
    expect(firstIndex(rows, "a")).toBe(2);
    expect(nextIndex(rows, 2)).toBe(1);
    expect(nextIndex(rows, 1)).toBeNull();
    expect(totals(rows)).toMatchObject({ earned: 2, max: 6, remaining: 1 });
  });
  it("не затирает ручной ноль и не передаёт вычисленные баллы как ручные", () => {
    const draft = { ...draftOf(item), points: { a: 0, b: 1 }, notes: { a: "Перепроверь" } };
    expect(totals(marks(item, draft))).toMatchObject({ earned: 1, remaining: 0, manual: 2 });
    expect(command(draft, 7, false)).toMatchObject({
      revision: 7,
      manual_points: { a: 0, b: 1 },
      publish: false,
      comments: { a: "Перепроверь" },
    });
  });
  it("в скане нужно оценить каждый вопрос", () => {
    expect(totals(marks({ ...item, paper: true }, draftOf(item)))).toMatchObject({
      remaining: 3,
      earned: 0,
      graded: 0,
    });
  });
});
