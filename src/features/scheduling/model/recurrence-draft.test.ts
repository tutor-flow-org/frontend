import { describe, expect, it } from "vitest";
import { recurrenceInput, type RecurrenceDraft } from "./recurrence-draft";
const rule: RecurrenceDraft = {
  frequency: "weekly",
  interval: 2,
  end: "until",
  until: "2030-12-01",
  slots: [{ weekday: 2, starts_at: "18:00", duration_minutes: 45 }],
  skipNonexistent: true,
};
describe("BR-037: параметры создания серии", () => {
  it("окончание по дате не отправляет скрытый счётчик повторений", () => {
    expect(recurrenceInput(rule, 8, "2030-01-01")).toEqual({
      frequency: "weekly",
      interval: 2,
      until: "2030-12-01",
      weekly_slots: rule.slots,
      nonexistent_time: "skip",
    });
  });
  it("бессрочный месячный план не наследует недельные дни или прежнюю дату окончания", () => {
    expect(
      recurrenceInput({ ...rule, frequency: "monthly", end: "never" }, 8, "2030-01-01"),
    ).toEqual({ frequency: "monthly", interval: 2, nonexistent_time: "skip" });
  });
  it("отклоняет обратную дату окончания и нулевой интервал до команды API", () => {
    expect(() => recurrenceInput({ ...rule, until: "2029-01-01" }, 8, "2030-01-01")).toThrow();
    expect(() => recurrenceInput({ ...rule, interval: 0 }, 8, "2030-01-01")).toThrow();
  });
});
