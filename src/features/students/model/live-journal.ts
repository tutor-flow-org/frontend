import type { TeacherWork } from "../../assignments/api/works";
import type { LiveLesson } from "../../scheduling/api/lessons";
import type { TeacherCard } from "../api/students";
import type { RecentLesson } from "@/shared/cabinet/model/types";
import { cardColor } from "@/shared/cabinet/model/card-color";
import { initialsOf } from "./new-student";
import { zonedParts } from "@/shared/dates/zoned";
import { addDays } from "@/shared/dates/dates";

export type JournalEntry = RecentLesson & {
  label?:
    | "Нет отметки"
    | "Пропуск"
    | "Не состоялся"
    | "Задано"
    | "На проверке"
    | "Опубликовано"
    | "Не сдано"
    | "Нет данных"
    | "По плану";
  attendance?: "present" | "absent";
};

export type JournalRecord = {
  id: string;
  name: string;
  initials: string;
  color: ReturnType<typeof cardColor>;
  goal: string;
  recentLessons: JournalEntry[];
  balance: number | null;
  stats: { attendance: number | null; average: number | null };
  next: LiveLesson | null;
  latest: JournalEntry | null;
};

type Work = Pick<
  TeacherWork,
  "card_id" | "lesson_id" | "progress" | "title" | "cancelled_at" | "due_at" | "created_at"
>;

function result(
  works: Work[] | undefined,
  instant: number,
): Pick<JournalEntry, "homework" | "label"> {
  if (!works?.length) return { homework: null };
  let done = 0,
    total = 0,
    submitted = false,
    published = false,
    overdue = true;
  for (const work of works) {
    const tests = work.progress ?? [];
    // Наличие материала без теста ничего не говорит о факте сдачи.
    if (!tests.length || !work.due_at || Date.parse(work.due_at) >= instant) overdue = false;
    for (const test of tests) {
      if (test.submitted_at) submitted = true;
      if (!test.published_at) continue;
      published = true;
      if (test.points != null && test.maximum_points != null) {
        done += test.points;
        total += test.maximum_points;
        continue;
      }
      for (const question of test.questions) {
        done += question.points;
        total += question.maximum;
      }
    }
  }
  const title = works.map((w) => w.title || "Работа").join(", ");
  if (total > 0) return { homework: { title, done, total } };
  if (published) return { homework: null, label: "Опубликовано" };
  if (!submitted && overdue) return { homework: null, label: "Не сдано" };
  return { homework: null, label: submitted ? "На проверке" : "Задано" };
}

export function buildJournal(
  cards: TeacherCard[],
  lessons: LiveLesson[],
  works: Work[] | undefined,
  debts: Map<string, number> | undefined,
  {
    today,
    instant,
    timezone,
    period,
  }: { today: string; instant: number; timezone: string; period: number },
): JournalRecord[] {
  const start = addDays(today, 1 - period);
  const end = addDays(today, 30);
  const records = new Map<string, JournalRecord>();
  for (const card of cards) {
    records.set(card.id, {
      id: card.id,
      name: card.name,
      color: cardColor(card.id),
      initials: initialsOf(card.name),
      goal: "",
      balance: debts ? -(debts.get(card.id) ?? 0) : null,
      next: null,
      latest: null,
      recentLessons: [],
      stats: { attendance: null, average: null },
    });
  }
  const assignments = new Map<string, Work[]>();
  const latest = new Map<string, Work>();
  for (const work of works ?? []) {
    if (work.cancelled_at || !records.has(work.card_id)) continue;
    const previous = latest.get(work.card_id);
    if (!previous || Date.parse(previous.created_at) < Date.parse(work.created_at))
      latest.set(work.card_id, work);
    if (!work.lesson_id) continue;
    const key = work.lesson_id + ":" + work.card_id;
    const list = assignments.get(key) ?? [];
    list.push(work);
    assignments.set(key, list);
  }
  for (const lesson of lessons) {
    const { date } = zonedParts(lesson.startsAt, timezone);
    for (const participant of lesson.participants ?? []) {
      const row = records.get(participant.card_id);
      if (!row) continue;
      const cancelled = participant.cancelled || lesson.status === "cancelled";
      const topic = lesson.title || "Урок";
      if (
        !cancelled &&
        lesson.status === "scheduled" &&
        date <= end &&
        Date.parse(lesson.startsAt) >= instant &&
        (!row.next || Date.parse(lesson.startsAt) < Date.parse(row.next.startsAt))
      )
        row.next = lesson;
      if (
        !cancelled &&
        lesson.originalDate &&
        lesson.originalDate !== date &&
        lesson.originalDate >= start &&
        lesson.originalDate <= today
      ) {
        row.recentLessons.push({
          date: lesson.originalDate,
          topic,
          status: "moved",
          homework: null,
        });
      }
      if (date < start || date > today) continue;
      const status = cancelled ? "cancelled" : "done";
      const entry: JournalEntry = { date, topic, status, homework: null };
      if (!cancelled) {
        if (lesson.status === "no_show") entry.label = "Не состоялся";
        else if (lesson.status === "scheduled")
          entry.label = Date.parse(lesson.endsAt) > instant ? "По плану" : "Нет отметки";
        else {
          if (participant.attendance === "present" || participant.attendance === "absent")
            entry.attendance = participant.attendance;
          const assigned = assignments.get(lesson.id + ":" + row.id);
          if (!works) entry.label = "Нет данных";
          else Object.assign(entry, result(assigned, instant));
          if (participant.attendance === "absent") entry.label = "Пропуск";
        }
      }
      row.recentLessons.push(entry);
    }
  }
  for (const row of records.values()) {
    const marked = row.recentLessons.filter((l) => l.attendance);
    const grades = row.recentLessons.flatMap((l) =>
      l.homework?.done != null ? [l.homework.done / l.homework.total] : [],
    );
    row.stats.attendance = marked.length
      ? Math.round((100 * marked.filter((l) => l.attendance === "present").length) / marked.length)
      : null;
    row.stats.average = grades.length
      ? Math.round((100 * grades.reduce((sum, v) => sum + v, 0)) / grades.length)
      : null;
    const last = latest.get(row.id);
    if (last)
      row.latest = {
        date: zonedParts(last.created_at, timezone).date,
        topic: last.title || "Работа",
        status: "done",
        ...result([last], instant),
      };
    row.recentLessons.sort((a, b) => a.date.localeCompare(b.date));
  }
  return [...records.values()];
}
