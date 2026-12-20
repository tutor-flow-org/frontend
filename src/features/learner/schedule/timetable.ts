import type { OwnLesson } from "@/features/scheduling/api/participant-schedule";
import type { CabinetCard } from "@/features/students/api/students";
import type { StudentWork } from "@/features/assignments/api/works";
import { canContinueWork } from "@/features/learning/model/next-step";
import { lessonJoinUrl, validMeetingUrl } from "@/features/scheduling/model/meeting-url";
import { toMinutes } from "@/shared/cabinet/model/time";
import { zonedParts } from "@/shared/dates/zoned";
import { formatDayMonth, parseDate, toDateString } from "@/shared/dates/dates";
import { familyState } from "../learner-schedule";

export function validDay(date: string | null) {
  return date && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && toDateString(parseDate(date)) === date
    ? date
    : null;
}

function countdown(minutes: number) {
  const last = minutes % 10;
  const unit =
    minutes >= 11 && minutes <= 14
      ? "минут"
      : last === 1
        ? "минуту"
        : last >= 2 && last <= 4
          ? "минуты"
          : "минут";
  return "Через " + minutes + " " + unit;
}

function tone(subject: string) {
  if (/матем|геометр|алгебр/i.test(subject)) return "purple";
  if (/англ|биолог|хими/i.test(subject)) return "mint";
  if (/истор|общество|географ/i.test(subject)) return "orange";
  if (/русск/i.test(subject)) return "blue";
  return ["blue", "purple", "mint", "orange"][
    Array.from(subject).reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4
  ];
}

export function timetableEntry(lesson: OwnLesson, card: CabinetCard, zone: string, now: number) {
  const starts = Date.parse(lesson.starts_at);
  const ends = starts + lesson.duration_minutes * 60000;
  const { date, time: start } = zonedParts(starts, zone);
  const finish = zonedParts(ends, zone);
  const subject =
    lesson.subject || lesson.profile_subject || card.subject || lesson.title || "Занятие";
  const topic = lesson.title && lesson.title !== subject ? lesson.title : null;
  const cancelled = lesson.cancelled || lesson.participation_cancelled;
  const declined = lesson.confirmation.state === "declined";
  const active = !cancelled && !declined && lesson.outcome === "unrecorded" && ends > now;
  const minutes = Math.ceil((starts - now) / 60000);
  const url = lessonJoinUrl(lesson, now);
  const online = url && validMeetingUrl(url) ? url : null;
  const reply = active && card.canManageSchedule && lesson.can_reply;
  const status =
    !cancelled && declined
      ? "Участие отклонено"
      : !active
        ? familyState(lesson, now)
        : minutes <= 0
          ? "Идёт урок"
          : minutes <= 60
            ? countdown(minutes)
            : reply
              ? "Нужно подтвердить"
              : lesson.confirmation.state === "accepted"
                ? "Подтверждено"
                : familyState(lesson, now);
  const format = lesson.delivery_format;
  return {
    lesson,
    card,
    key: card.id + ":" + lesson.id,
    subject,
    topic,
    tone: tone(subject.toLowerCase()),
    teacher: card.teacherName || "Преподаватель",
    date,
    start,
    end: finish.time,
    range:
      start + "–" + finish.time + (finish.date === date ? "" : ", " + formatDayMonth(finish.date)),
    status,
    active,
    minutes,
    reply,
    online,
    join: minutes <= 5 ? online : null,
    format: online || format === "online" ? "Онлайн" : format === "offline" ? "Очно" : format,
    startMinute: toMinutes(start),
    endMinute: finish.date === date ? toMinutes(finish.time) : 1440,
  };
}

export type Entry = ReturnType<typeof timetableEntry>;
export type Day = { date: string; entries: Entry[] };

export function selectedEntry(entries: Entry[], key: string | null) {
  return entries.find((e) => e.key === key) ?? entries.find((e) => e.active) ?? entries.at(-1);
}

export function lessonWorks(entry: Entry, works: StudentWork[]) {
  return works.filter(
    (w) =>
      w.card_id === entry.card.id &&
      w.lesson_id === entry.lesson.id &&
      w.content_visible &&
      !w.archived &&
      !w.cancelled_at,
  );
}

export function workStatus(w: StudentWork, now: number) {
  if (canContinueWork(w, now))
    return w.next_test?.started ? "Продолжить задание" : "Открыть задание";
  if ((w.tests_submitted ?? 0) > (w.tests_published ?? 0)) return "Задание на проверке";
  if (w.latest_result || w.tests_published) return "Посмотреть результат";
  return "Материалы к уроку";
}

// При пересечении или неоднозначном местном времени показываем список.
export function gridWindow(days: Day[]) {
  const entries = days.flatMap((d) => d.entries);
  if (
    !entries.length ||
    days.some((d) =>
      d.entries.some(
        (e, i) =>
          e.endMinute - e.startMinute < 30 ||
          (i > 0 && d.entries[i - 1]!.endMinute > e.startMinute),
      ),
    )
  )
    return null;
  const first = Math.floor(Math.min(...entries.map((e) => e.startMinute)) / 60);
  const last = Math.ceil(Math.max(...entries.map((e) => e.endMinute)) / 60);
  const start = Math.min(20, first);
  const hours = Math.max(4, last - start);
  const shortest = Math.min(...entries.map((e) => e.endMinute - e.startMinute));
  return { start, hours, rowHeight: Math.max(56, Math.ceil((48 * 60) / shortest)) };
}
