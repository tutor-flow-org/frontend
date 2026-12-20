import type { StudentWork } from "@/features/assignments/api/works";
import type { CabinetCard } from "@/features/students/api/students";
import type { OwnLesson } from "@/features/scheduling/api/participant-schedule";
import { lessonJoinUrl, validMeetingUrl } from "@/features/scheduling/model/meeting-url";
import { studentRoutes } from "@/config/routes";
import { addDays, formatDayMonth } from "@/shared/dates/dates";
import { zonedParts } from "@/shared/dates/zoned";
import type { StudentHomeLesson } from "./student-home";

export type HomeTask = {
  title: string;
  subject: string;
  description: string;
  href: string;
  status: "active" | "pending" | "material";
  progress?: StudentWork["next_test"];
};

export type HomeReview = {
  title: string;
  teacher: string;
  href: string;
  score: NonNullable<StudentWork["latest_result"]>;
};

export function dayLabel(date: string, today: string) {
  return date === today ? "Сегодня" : date === addDays(today, 1) ? "Завтра" : formatDayMonth(date);
}

export function workLink(work: StudentWork, item?: string) {
  const params = new URLSearchParams({ card: work.card_id, work: work.id, view: "work" });
  if (item) params.set("item", item);
  return `${studentRoutes.home}?${params}`;
}

const deadline = (work: StudentWork) => (work.due_at ? Date.parse(work.due_at) : Infinity);

export function canContinueWork(work: StudentWork, now: number) {
  return (
    work.content_visible &&
    !work.archived &&
    !work.cancelled_at &&
    (!!work.next_test ||
      (work.next_test === undefined && !work.tests_submitted && !work.tests_published)) &&
    (work.allow_late || deadline(work) > now)
  );
}

export function homeWorks(
  works: StudentWork[],
  cards: CabinetCard[],
  timezone: string,
  now: number,
  lessons: OwnLesson[] = [],
) {
  const today = zonedParts(now, timezone).date;
  const tasks: HomeTask[] = [];
  let review: HomeReview | undefined;
  const available = works
    .filter((w) => w.content_visible && !w.cancelled_at && !w.archived)
    .sort(
      (a, b) =>
        Number(!!b.next_test?.started) - Number(!!a.next_test?.started) ||
        deadline(a) - deadline(b) ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  for (const work of available) {
    const card = cards.find((c) => c.id === work.card_id);
    if (!card || card.archived) continue;
    const score = work.latest_result;
    if (
      score &&
      (!review || Date.parse(score.published_at) > Date.parse(review.score.published_at))
    ) {
      review = {
        score,
        teacher: card.teacherName || "Преподаватель",
        title: work.title,
        href: workLink(work, score.item_id),
      };
    }
    const progress = work.next_test;
    const submitted = work.tests_submitted ?? 0;
    const pending = submitted > (work.tests_published ?? 0);
    const active = canContinueWork(work, now);
    const status = active ? "active" : pending ? "pending" : "material";
    if (!active && !pending && (submitted || work.tests_published || deadline(work) <= now))
      continue;
    const lesson =
      work.lesson_id && lessons.find((l) => l.id === work.lesson_id && l.card_id === card.id);
    const subject = (lesson && lesson.subject) || card.subject || card.teacherName || "Задание";
    const due = work.due_at ? zonedParts(work.due_at, timezone) : null;
    const description =
      status === "material"
        ? "Материалы к занятию"
        : pending && !active
          ? subject
          : !due
            ? "Без срока"
            : deadline(work) <= now
              ? "Срок прошёл, работу ещё можно сдать"
              : `Сдать ${dayLabel(due.date, today).toLowerCase()} до ${due.time}`;
    tasks.push({
      title: work.title,
      subject,
      description,
      href: workLink(work, progress?.item_id),
      status,
      progress,
    });
  }
  const order = { active: 0, pending: 1, material: 2 };
  return { tasks: tasks.sort((a, b) => order[a.status] - order[b.status]), review };
}

export function homeLessons(
  lessons: OwnLesson[],
  cards: CabinetCard[],
  timezone: string,
  now: number,
): StudentHomeLesson[] {
  return lessons.flatMap((lesson) => {
    const starts = Date.parse(lesson.starts_at);
    const end = starts + lesson.duration_minutes * 60000;
    if (
      lesson.cancelled ||
      lesson.participation_cancelled ||
      lesson.confirmation.state === "declined" ||
      lesson.outcome !== "unrecorded" ||
      end <= now
    )
      return [];
    const start = zonedParts(starts, timezone);
    const url = lessonJoinUrl(lesson, now);
    const minutes = Math.ceil((starts - now) / 60000);
    return [
      {
        id: `${lesson.card_id}:${lesson.id}`,
        studentId: lesson.card_id,
        date: start.date,
        start: start.time,
        end: zonedParts(end, timezone).time,
        minutes,
        subject: lesson.subject || lesson.title || "Занятие",
        meetingUrl: minutes <= 5 && url && validMeetingUrl(url) ? url : null,
        href: `${studentRoutes.schedule}?${new URLSearchParams({ card: lesson.card_id, lesson: lesson.id })}`,
        teacher: cards.find((card) => card.id === lesson.card_id)?.teacherName || "Преподаватель",
        kind: lesson.subject?.toLowerCase().includes("матем")
          ? ("math" as const)
          : ("russian" as const),
      },
    ];
  });
}

export function nextStep(lessons: StudentHomeLesson[], tasks: HomeTask[], review?: HomeReview) {
  const lesson = lessons.find((l) => l.meetingUrl);
  const task = tasks.find((t) => t.status === "active");
  if (lesson) return { kind: "lesson" as const, lesson };
  if (task) return { kind: "task" as const, task };
  if (review) return { kind: "review" as const, review };
  return { kind: "free" as const };
}
