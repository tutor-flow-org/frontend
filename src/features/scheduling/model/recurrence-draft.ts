import type { RecurrenceInput, WeeklySlot, Frequency } from "../api/series-operations";
import { MIN_LIVE_DURATION, MAX_LIVE_DURATION } from "./live-lesson";

export type RecurrenceDraft = {
  frequency: Frequency;
  interval: number;
  end: "count" | "until" | "never";
  until: string;
  slots: WeeklySlot[];
  skipNonexistent: boolean;
};

export function recurrenceInput(
  rule: RecurrenceDraft,
  count: number,
  firstDate: string,
): RecurrenceInput {
  if (!Number.isInteger(rule.interval) || rule.interval < 1)
    throw new Error("Укажите целый положительный интервал повторения.");
  if (rule.end === "until" && (!rule.until || rule.until < firstDate))
    throw new Error("Дата окончания должна быть не раньше начала серии.");
  const slots = rule.frequency === "weekly" ? rule.slots : [];
  if (
    slots.some(
      (slot) =>
        !/^\d{2}:\d{2}$/.test(slot.starts_at) ||
        !Number.isInteger(slot.duration_minutes) ||
        slot.duration_minutes < MIN_LIVE_DURATION ||
        slot.duration_minutes > MAX_LIVE_DURATION,
    )
  )
    throw new Error("Проверьте время и длительность каждого дня повторения.");
  return {
    frequency: rule.frequency,
    interval: rule.interval,
    ...(rule.end === "count" ? { count } : rule.end === "until" ? { until: rule.until } : {}),
    ...(slots.length ? { weekly_slots: [...slots].sort((a, b) => a.weekday - b.weekday) } : {}),
    ...(rule.skipNonexistent ? { nonexistent_time: "skip" as const } : {}),
  };
}
