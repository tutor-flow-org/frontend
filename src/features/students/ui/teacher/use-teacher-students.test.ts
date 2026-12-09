import { describe, expect, it } from "vitest";
import type { TeacherCard } from "../../api/students";
import { placeCard } from "./use-teacher-students";

const card = (id: string, status: TeacherCard["status"] = "active"): TeacherCard => ({
  id,
  name: id,
  note: null,
  hasStudentAccount: false,
  status,
});

describe("placeCard", () => {
  it("переносит карточку в архив и обратно, наверх списка", () => {
    const data = { active: [card("a"), card("b")], archived: [card("c", "archived")] };
    const archived = placeCard(data, card("b", "archived"));
    expect(archived.active.map((item) => item.id)).toEqual(["a"]);
    expect(archived.archived.map((item) => item.id)).toEqual(["b", "c"]);
    const restored = placeCard(archived, card("c"));
    expect(restored.active.map((item) => item.id)).toEqual(["c", "a"]);
    expect(restored.archived.map((item) => item.id)).toEqual(["b"]);
    expect(data).toEqual({ active: [card("a"), card("b")], archived: [card("c", "archived")] });
  });
});
