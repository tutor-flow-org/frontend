import { Temporal } from "@js-temporal/polyfill";
import type { CalendarBlock } from "../api/calendar-blocks";
import type { DateRange } from "./schedule-range";

export type BusyPeriod = {
  id: string;
  date: string;
  start: string;
  end: string;
  durationMin: number;
  gridDurationMin: number;
};
const clock = (value: Temporal.ZonedDateTime) =>
  `${String(value.hour).padStart(2, "0")}:${String(value.minute).padStart(2, "0")}`;

/** Делим UTC-интервал по местным дням; обход ограничен текущим окном календаря. */
export function calendarBusy(
  blocks: CalendarBlock[],
  timeZone: string,
  range: DateRange,
): BusyPeriod[] {
  const from = Temporal.PlainDate.from(range.from).toZonedDateTime(timeZone).toInstant();
  const to = Temporal.PlainDate.from(range.to)
    .add({ days: 1 })
    .toZonedDateTime(timeZone)
    .toInstant();
  const result: BusyPeriod[] = [];
  for (const block of blocks) {
    const start = Temporal.Instant.from(block.starts_at);
    const finish = start.add({ minutes: block.duration_minutes });
    let cursor = Temporal.Instant.compare(start, from) < 0 ? from : start;
    const end = Temporal.Instant.compare(finish, to) > 0 ? to : finish;
    while (Temporal.Instant.compare(cursor, end) < 0) {
      const local = cursor.toZonedDateTimeISO(timeZone);
      const midnight = local.startOfDay().add({ days: 1 }).toInstant();
      const stop = Temporal.Instant.compare(end, midnight) < 0 ? end : midnight;
      const last = stop.toZonedDateTimeISO(timeZone);
      const atMidnight = Temporal.Instant.compare(stop, midnight) === 0;
      const startMinute = local.hour * 60 + local.minute;
      const endMinute = atMidnight ? 1440 : last.hour * 60 + last.minute;
      result.push({
        id: `${block.id}:${local.toPlainDate()}`,
        date: local.toPlainDate().toString(),
        start: clock(local),
        end: atMidnight ? "24:00" : clock(last),
        durationMin: (stop.epochMilliseconds - cursor.epochMilliseconds) / 60000,
        gridDurationMin: Math.max(1, endMinute - startMinute),
      });
      cursor = stop;
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}
