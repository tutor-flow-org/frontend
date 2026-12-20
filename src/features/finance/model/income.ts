import type { Schema } from "@/shared/api/schema";
import { addMonths } from "@/shared/dates/dates";
import type { LessonPayment } from "../api/lesson-payments";

export type Month = Schema<"PaymentMonthView">;
export type Period = 6 | 12 | "all";
export const cents = (amount: string) => Math.round(Number(amount) * 100);
export const rub = (amount: number) =>
  (amount / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }) + " ₽";
export const shift = (month: string, delta: number) => addMonths(month + "-01", delta).slice(0, 7);
export const label = (month: string, short = false) =>
  new Date(month + "-01T12:00:00")
    .toLocaleDateString("ru-RU", {
      month: short ? "short" : "long",
      year: short ? "2-digit" : "numeric",
    })
    .replace(/ г\.$/, "");

export function timeline(rows: Month[], current: string, period: Period) {
  const map = new Map(rows.map((row) => [row.month, row]));
  const first =
    period === "all"
      ? rows.reduce((min, row) => (row.month < min ? row.month : min), current)
      : shift(current, 1 - period);
  const result = [];
  for (let m = first; m <= current; m = shift(m, 1)) {
    const item = map.get(m);
    result.push({
      month: m,
      amount: cents(item?.received ?? "0"),
      lessons: item?.lessons ?? 0,
      payments: item?.payments ?? 0,
    });
  }
  return result;
}
export function change(rows: Month[], month: string) {
  const previous = cents(rows.find((row) => row.month === shift(month, -1))?.received ?? "0");
  const now = cents(rows.find((row) => row.month === month)?.received ?? "0");
  if (!previous) return null;
  return Math.round(((now - previous) * 1000) / previous) / 10;
}
type Paid = Pick<LessonPayment, "card_id" | "participant_name" | "received">;
export function byStudent(rows: Paid[]) {
  const people = new Map<string, { id: string; name: string; value: number; count: number }>();
  for (const row of rows) {
    const id = row.card_id;
    const p = people.get(id) ?? { id, name: row.participant_name, value: 0, count: 0 };
    p.value += cents(row.received.amount);
    p.count++;
    people.set(id, p);
  }
  return [...people.values()].sort((a, b) => b.value - a.value);
}
