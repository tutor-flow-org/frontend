import { it, expect } from "vitest";
import { timeline, change, byStudent } from "./income";

const rows = [
  { month: "2025-11", received: "1200.00", lessons: 2, payments: 3 },
  { month: "2026-12", received: "2000.00", lessons: 1, payments: 1 },
  { month: "2027-01", received: "2250.00", lessons: 3, payments: 2 },
];
it("включает пропуски и границу года, все месяцы с первой активности", () => {
  expect(timeline(rows, "2027-01", 6)).toHaveLength(6);
  expect(timeline(rows, "2027-01", 12)[0]).toMatchObject({ month: "2026-02", amount: 0 });
  expect(timeline(rows, "2027-01", "all")).toHaveLength(15);
  expect(timeline([], "2027-01", "all")).toHaveLength(1);
  expect(change(rows, "2027-01")).toBe(12.5);
  expect(change(rows, "2026-12")).toBeNull();
  expect(change(rows, "2026-01")).toBeNull();
  expect(change(rows, "2025-12")).toBe(-100);
});
it("суммирует копейки и не объединяет тёзок", () => {
  const base = {
    participant_name: "Анна",
    received: { amount: "100.10", currency: "RUB" as const },
  };
  expect(byStudent(["a", "b", "a"].map((card_id) => ({ ...base, card_id })))).toEqual([
    { id: "a", value: 20020, name: "Анна", count: 2 },
    { id: "b", value: 10010, name: "Анна", count: 1 },
  ]);
});
