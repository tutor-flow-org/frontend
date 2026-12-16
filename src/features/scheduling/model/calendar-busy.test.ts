import { describe, expect, it } from "vitest";
import { calendarBusy } from "./calendar-busy";
const block = {
  id: "busy-1",
  starts_at: "2026-12-12T16:30:00Z",
  duration_minutes: 120,
  timezone: "UTC",
};
describe("BR-004: личная занятость в календаре", () => {
  it("разбивает переход через полночь в зоне просмотра и сохраняет длительность", () => {
    const result = calendarBusy([block], "Asia/Novosibirsk", {
      from: "2026-12-12",
      to: "2026-12-13",
    });
    expect(
      result.map(({ date, start, end, durationMin }) => ({ date, start, end, durationMin })),
    ).toEqual([
      { date: "2026-12-12", start: "23:30", end: "24:00", durationMin: 30 },
      { date: "2026-12-13", start: "00:00", end: "01:30", durationMin: 90 },
    ]);
  });
  it("обрезает только видимое окно и не рисует занятость за его пределами", () => {
    expect(
      calendarBusy([block], "Asia/Novosibirsk", { from: "2026-12-13", to: "2026-12-13" }),
    ).toMatchObject([{ date: "2026-12-13", start: "00:00", end: "01:30", durationMin: 90 }]);
    expect(calendarBusy([block], "UTC", { from: "2026-12-13", to: "2026-12-14" })).toEqual([]);
  });
  it("сохраняет реальные 23 часа при переходе на летнее время", () => {
    const result = calendarBusy(
      [{ ...block, starts_at: "2026-03-29T00:00:00Z", duration_minutes: 1380 }],
      "Europe/London",
      { from: "2026-03-29", to: "2026-03-29" },
    );
    expect(result).toMatchObject([
      {
        date: "2026-03-29",
        start: "00:00",
        end: "24:00",
        durationMin: 1380,
        gridDurationMin: 1440,
      },
    ]);
  });
});
