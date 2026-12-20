import { describe, expect, it } from "vitest";
import type { StudentWork } from "@/features/assignments/api/works";
import { library, materialDate, matches } from "./library";

const work: StudentWork = {
  id: "w1",
  card_id: "c",
  title: "Урок",
  subject: "Русский язык",
  lesson_id: null,
  created_at: "2026-12-19T13:00Z",
  opens_at: "2026-12-19T22:00Z",
  allow_late: false,
  due_at: null,
  archived: false,
  cancelled_at: null,
  content_visible: true,
  materials: [
    {
      item_id: "i",
      title: "Словарь",
      media_type: "application/pdf",
      filename: "pairs.pdf",
      has_links: false,
      opened: false,
      favorite: true,
    },
  ],
};
const card = {
  id: "c",
  teacherName: "Алёна Сергеевна",
  name: "Ученик",
  archived: false,
  canManageSchedule: false,
  subject: null,
};

describe("Материалы ученика", () => {
  it("группирует по предмету, показывает новые выдачи раньше и сохраняет старые без предмета", () => {
    const data = library(
      [
        work,
        { ...work, id: "w2", subject: " русский  ЯЗЫК ", opens_at: "2026-12-20T14:00Z" },
        { ...work, id: "w3", archived: true, subject: null },
        { ...work, id: "w4", content_visible: false },
        { ...work, id: "w5", cancelled_at: work.opens_at },
      ],
      [card],
    );
    expect(data.folders.map(([key, f]) => [key, f.count])).toEqual([
      ["русский язык", 2],
      ["общее", 1],
    ]);
    expect(data.items.map((m) => m.uid)).toEqual(["w2-i", "w1-i", "w3-i"]);
  });
  it("учитывает часовой пояс ученика, имя репетитора и имя файла", () => {
    const entry = library([work], [card]).items[0]!;
    expect(matches(entry, "алена")).toBe(true);
    expect(matches(entry, "pairs")).toBe(true);
    expect(matches(entry, "физика")).toBe(false);
    expect(materialDate(entry, "Europe/Moscow", "2026-12-20")).toBe("Сегодня");
    expect(materialDate(entry, "UTC", "2026-12-20")).toBe("Вчера");
  });
});
