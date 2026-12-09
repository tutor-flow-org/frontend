import { useSessionQuery } from "../../../../shared/api/query";
import { useQueryClient } from "@tanstack/react-query";
import { apiContextEpoch } from "../../../../shared/api/client";
import { lessonsApi, type LiveLesson } from "../../api/lessons";
import { studentsApi, type TeacherCard } from "../../../students/api/students";
import { addDays } from "../../../../shared/cabinet/model/dates";
import type { DateRange } from "../../model/scheduleRange";
import { zonedDayStart } from "../../../../shared/cabinet/model/zoned";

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
  const client = useQueryClient();
  const key = ["teacher", "schedule", from, to] as const;
  const epoch = apiContextEpoch();
  const query = useSessionQuery(key, async (signal) => {
    const [lessons, cards] = await Promise.all([
      lessonsApi.list(from, to, signal),
      studentsApi.cards(signal),
    ]);
    return { lessons, cards };
  });
  const state: LiveScheduleState = query.data
    ? { kind: "ready", ...query.data }
    : query.isError
      ? { kind: "failed" }
      : { kind: "loading" };
  const reload = async () => {
    await query.refetch();
  };
  const apply = (changed: LiveLesson[]) => {
    if (epoch !== apiContextEpoch()) return;
    client.setQueryData<{ lessons: LiveLesson[]; cards: TeacherCard[] }>(
      ["session", epoch, ...key],
      (data) => (data ? { ...data, lessons: mergeLessons(data.lessons, changed) } : data),
    );
    // Other cached windows may contain the same lesson.
    void client.invalidateQueries({
      queryKey: ["session", epoch, "teacher", "schedule"],
      refetchType: "none",
    });
  };
  return { state, reload, retry: () => void reload(), apply };
}
