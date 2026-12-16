import { LocalTimeError } from "./local-time-error";
/**
 * Время в часовом поясе профиля (docs/api/lessons.md): API принимает и отдаёт UTC, интерфейс показывает
 * и принимает дату и время в зоне профиля.
 */

import { Temporal } from "@js-temporal/polyfill";

export type ZonedParts = { date: string; time: string };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let cached = formatters.get(timeZone);
  if (!cached) {
    cached = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, cached);
  }
  return cached;
}

function wallClock(ms: number, timeZone: string) {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(new Date(ms))
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Момент из API — дата и время на часах зоны. */
export function zonedParts(iso: string | number, timeZone: string): ZonedParts {
  const wall = wallClock(typeof iso === "number" ? iso : Date.parse(iso), timeZone);
  return {
    date: `${wall.year}-${pad(wall.month)}-${pad(wall.day)}`,
    time: `${pad(wall.hour)}:${pad(wall.minute)}`,
  };
}

export { LocalTimeError } from "./local-time-error";

export function zonedToUtc(
  date: string,
  time: string,
  timeZone: string,
  ambiguousTime?: "earlier" | "later",
): string {
  try {
    const local = Temporal.PlainDateTime.from(`${date}T${time}`, { overflow: "reject" });
    const zoned = local.toZonedDateTime(timeZone, { disambiguation: ambiguousTime ?? "reject" });
    if (!zoned.toPlainDateTime().equals(local)) throw new LocalTimeError();
    return zoned.toInstant().toString({ smallestUnit: "second" });
  } catch (error) {
    if (error instanceof RangeError) throw new LocalTimeError();
    throw error;
  }
}

/** Начало календарного дня, а не произвольное время, введённое пользователем. */
export function zonedDayStart(date: string, timeZone: string): string {
  return Temporal.PlainDate.from(date)
    .toZonedDateTime(timeZone)
    .toInstant()
    .toString({ smallestUnit: "second" });
}

/** «Сегодня» и «сейчас» на часах зоны профиля. */
export function nowIn(timeZone: string, now: number = Date.now()): { today: string; now: string } {
  const parts = zonedParts(now, timeZone);
  return { today: parts.date, now: parts.time };
}
