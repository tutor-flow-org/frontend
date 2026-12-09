import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { lessonsApi, type LiveLesson } from "../../api/lessons";
import { studentsApi, type TeacherCard } from "../../../students/api/students";
import { addDays } from "../../../../shared/dates/dates";
import type { DateRange } from "../../model/schedule-range";
import { zonedDayStart } from "../../../../shared/dates/zoned";

export type LiveScheduleState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; lessons: LiveLesson[]; cards: TeacherCard[] };

/** Окно календаря: от начала первого дня до начала дня после последнего — на часах зоны профиля. */
export function windowOf(range: DateRange, timeZone: string): { from: string; to: string } {
  return {
    from: zonedDayStart(range.from, timeZone),
    to: zonedDayStart(addDays(range.to, 1), timeZone),
  };
}

/** Заменить урок после действия; уроки, которых не было, — добавить (например, новая серия). */
export function mergeLessons(current: LiveLesson[], changed: LiveLesson[]): LiveLesson[] {
  const byId = new Map(current.map((lesson) => [lesson.id, lesson]));
  for (const lesson of changed) byId.set(lesson.id, lesson);
  return [...byId.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Уроки открытого окна и карточки (имена, кому можно поставить урок). После изменения расписания
 * сервер не даёт снимка между страницами — окно загружается заново (docs/api/lessons.md).
 */
export function useLiveSchedule(range: DateRange, timeZone: string) {
  const { from, to } = windowOf(range, timeZone);
  const cache = useSessionCache();
  const key = keys.lessons(from, to);
  const lessons = useSessionQuery(key, (signal) => lessonsApi.list(from, to, signal));
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const state: LiveScheduleState =
    lessons.isError || cards.isError
      ? { kind: "failed" }
      : lessons.data && cards.data
        ? { kind: "ready", lessons: lessons.data, cards: cards.data }
        : { kind: "loading" };
  const reload = async () => {
    await cache.invalidate(keys.schedule, keys.teacherCards, keys.learner);
  };
  const apply = (changed: LiveLesson[]) => {
    // Update the visible window immediately with confirmed responses only.
    void cache
      .set<LiveLesson[]>(key, (data) => {
        if (!data) return data;
        const ids = new Set(changed.map((lesson) => lesson.id));
        return mergeLessons(
          data.filter((lesson) => !ids.has(lesson.id)),
          changed.filter(
            (lesson) =>
              Date.parse(lesson.startsAt) >= Date.parse(from) &&
              Date.parse(lesson.startsAt) < Date.parse(to),
          ),
        );
      })
      .then(() => cache.invalidate(keys.schedule, keys.learner));
  };
  return { state, reload, retry: () => void reload(), apply };
}
