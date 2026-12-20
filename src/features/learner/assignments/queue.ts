import type { StudentWork } from "@/features/assignments/api/works";
import { canContinueWork, dayLabel, workLink } from "@/features/learning/model/next-step";
import { studentRoutes } from "@/config/routes";
import { zonedParts } from "@/shared/dates/zoned";

export const stages = { active: "В работе", waiting: "На проверке", graded: "Проверено" };
export type Stage = keyof typeof stages;
export function getStage(value: string | null): Stage {
  return value === "waiting" || value === "graded" ? value : "active";
}
export const stageLink = (stage: Stage) =>
  studentRoutes.tasks + (stage === "active" ? "" : "?status=" + stage);
const due = (work: StudentWork) => (work.due_at ? Date.parse(work.due_at) : Infinity);
export function queue(works: StudentWork[], now: number) {
  const result: Record<Stage, StudentWork[]> = { active: [], waiting: [], graded: [] };
  for (const work of works) {
    if (work.cancelled_at) continue;
    const published = work.tests_published ?? 0;
    const submitted = work.tests_submitted ?? 0;
    // Составная работа может содержать, например, и проверенный тест, и незавершённый.
    if (work.next_test || (!submitted && !published)) result.active.push(work);
    if (submitted > published) result.waiting.push(work);
    if (published) result.graded.push(work);
  }
  result.active.sort(
    (a, b) =>
      Number(canContinueWork(b, now)) - Number(canContinueWork(a, now)) ||
      due(a) - due(b) ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  result.graded.sort(
    (a, b) =>
      Date.parse(b.latest_result?.published_at ?? b.created_at) -
      Date.parse(a.latest_result?.published_at ?? a.created_at),
  );
  return result;
}
export function localDate(iso: string, zone: string, today: string) {
  const p = zonedParts(Date.parse(iso), zone);
  return dayLabel(p.date, today) + " в " + p.time;
}
export function queueEntry(w: StudentWork, stage: Stage, now: number, zone: string, today: string) {
  const t = w.next_test;
  const closed = due(w) <= now;
  const date = w.due_at ? localDate(w.due_at, zone, today).replace(" в ", " до ") : "Без срока";
  const pending = stage === "waiting";
  const graded = stage === "graded";
  const status = graded
    ? "Проверено"
    : pending
      ? "На проверке"
      : w.archived
        ? "В архиве"
        : !w.content_visible
          ? "Откроется " + localDate(w.opens_at, zone, today)
          : closed
            ? w.allow_late
              ? "Срок прошёл, можно сдать"
              : "Срок прошёл"
            : date;
  const type = t?.paper ? "В тетради" : t ? "Тест" : w.content_visible ? "Материал" : "Задание";
  const info =
    graded && w.latest_result
      ? w.latest_result.points + " из " + w.latest_result.maximum_points
      : graded
        ? "Открыть результат"
        : pending
          ? "Ждём оценки"
          : t && !t.paper
            ? "Ответов " + t.answered + " из " + t.total
            : type;
  const action = !canContinueWork(w, now)
    ? "Открыть"
    : t?.started
      ? "Продолжить"
      : t?.paper
        ? "Открыть работу"
        : "К тесту";
  const href =
    workLink(w, graded ? w.latest_result?.item_id : pending ? undefined : t?.item_id) +
    "&from=tasks&status=" +
    stage;
  return { status, type, action, info, href };
}
