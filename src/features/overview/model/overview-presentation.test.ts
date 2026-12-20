import { expect, it } from "vitest";
import { overviewPresentation } from "./overview-presentation";
import { lessonMark } from "./overview";

it("BR-054 BR-061: различает непроведённое занятие и проведённое, включая отметку до окончания", () => {
  const rows = overviewPresentation(
    ["completed", "no_show", "scheduled", "cancelled"].map((status, index) => ({
      id: String(index),
      studentId: "c",
      title: "Тема урока",
      date: "2026-12-14",
      start: "12:00",
      durationMin: 60,
      type: "individual" as const,
      recurring: false,
      status: status as "completed" | "no_show" | "scheduled" | "cancelled",
    })),
    "2026-12-14",
    "12:30",
    "Учитель",
  ).today;
  expect(rows).toHaveLength(3);
  expect(lessonMark(rows[0]!, [])).toBe("marked");
  expect(lessonMark(rows[1]!, [])).toBe("notHeld");
  expect(lessonMark(rows[2]!, [])).toBe("none");
  expect(rows[0]).toMatchObject({ goal: "Тема урока", durationMin: 60, past: false });
});

it("наполняет прежнюю главную реальными занятиями без вымышленных оплат и свободных окон", () => {
  const view = overviewPresentation(
    [
      {
        id: "lesson",
        studentId: "card",
        date: "2026-12-06",
        start: "10:00",
        durationMin: 60,
        type: "individual",
        recurring: false,
        status: "scheduled",
      },
    ],
    "2026-12-06",
    "12:00",
    "Имя из API",
  );
  expect(view.today[0]).toMatchObject({ id: "lesson", studentId: "card", past: true });
  expect(view.teacherName).toBe("Имя из API");
  expect(view.attention).toEqual([
    {
      kind: "lesson",
      title: "Отметьте прошедшие занятия",
      note: "Без отметки: 1",
    },
  ]);
  expect(view.week.capacity).toBe(0);
  expect(view.week).not.toHaveProperty("freeWindows");
  expect(view.exams).toEqual([]);
  expect(view.week.days.reduce((sum, day) => sum + day.lessons, 0)).toBe(1);
});
