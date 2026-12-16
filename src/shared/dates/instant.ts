import { timezoneCities } from "./timezone-cities";

/** Пояс профиля без технического идентификатора. Для недели учитываем смену смещения. */
export function timezoneLabel(timeZone: string, from?: string, to?: string): string {
  const part = (style: "longGeneric" | "shortOffset", instant?: string) =>
    new Intl.DateTimeFormat("ru-RU", { timeZone, timeZoneName: style })
      .formatToParts(instant ? new Date(instant) : undefined)
      .find((item) => item.type === "timeZoneName")
      ?.value.replace("GMT", "UTC");
  const name = timezoneCities[timeZone.split("/").at(-1) ?? ""] ?? part("longGeneric", from);
  if (!from) return name ?? timeZone;
  const start = part("shortOffset", from);
  const end = to && part("shortOffset", to);
  const offset = end && end !== start ? `${start} → ${end}` : start;
  return name && name !== start ? `${name} (${offset})` : (offset ?? timeZone);
}

export function formatInstantDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone }).format(
    new Date(iso),
  );
}

export function formatInstant(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}
