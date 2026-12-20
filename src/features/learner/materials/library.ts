import type { StudentWork } from "@/features/assignments/api/works";
import type { CabinetCard } from "@/features/students/api/students";
import { studentRoutes } from "@/config/routes";
import { addDays, formatDayMonth } from "@/shared/dates/dates";
import { zonedParts } from "@/shared/dates/zoned";

export const normalize = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru-RU").replaceAll("ё", "е");

export function library(works: StudentWork[], cards: CabinetCard[]) {
  const teachers = new Map(cards.map((c) => [c.id, c.teacherName || c.name || "Репетитор"]));
  const folders = new Map<string, { name: string; count: number; tone: string; symbol: string }>();
  const items = works
    .filter((w) => w.content_visible && !w.cancelled_at && w.materials?.length)
    .sort((a, b) => Date.parse(b.opens_at) - Date.parse(a.opens_at))
    .flatMap((w) => {
      const name = w.subject?.trim() || "Общее";
      const key = normalize(name);
      const folder = folders.get(key) ?? {
        name,
        count: 0,
        tone: color(key),
        symbol: initials(key),
      };
      const materials = w.materials ?? [];
      folder.count += materials.length;
      folders.set(key, folder);
      return materials.map((m) => ({
        ...m,
        folder,
        key,
        teacher: teachers.get(w.card_id) ?? "Репетитор",
        work: w,
        uid: w.id + "-" + m.item_id,
      }));
    });
  return {
    items,
    folders: [...folders.entries()].sort(
      (a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0], "ru"),
    ),
  };
}
export type Entry = ReturnType<typeof library>["items"][number];
const rank = (subject: string) =>
  subject.startsWith("русск")
    ? 0
    : subject.startsWith("математ")
      ? 1
      : subject.startsWith("английск")
        ? 2
        : subject === "общее"
          ? 9
          : 3;
function color(subject: string) {
  const index = rank(subject);
  if (index < 3) return ["purple", "mint", "orange"][index]!;
  return ["sky", "rose", "mint", "orange", "purple"][
    Array.from(subject).reduce((n, c) => n + c.charCodeAt(0), 0) % 5
  ]!;
}
function initials(subject: string) {
  switch (rank(subject)) {
    case 0:
      return "Аа";
    case 1:
      return "π";
    case 2:
      return "En";
    case 9:
      return "✦";
    default:
      return Array.from(subject).slice(0, 2).join("").toUpperCase();
  }
}
export function matches(m: Entry, query: string) {
  const q = normalize(query);
  return (
    !q ||
    [m.title, m.teacher, m.folder.name, m.filename ?? "", m.work.title].some((t) =>
      normalize(t).includes(q),
    )
  );
}
export function materialDate(m: Entry, zone: string, today: string) {
  const date = zonedParts(m.work.opens_at, zone).date;
  if (date === today) return "Сегодня";
  if (date === addDays(today, -1)) return "Вчера";
  return (
    formatDayMonth(date) + (date.slice(0, 4) !== today.slice(0, 4) ? " " + date.slice(0, 4) : "")
  );
}
export function materialHref(work: string, item: string) {
  return studentRoutes.materials + "?" + new URLSearchParams({ work, item });
}
