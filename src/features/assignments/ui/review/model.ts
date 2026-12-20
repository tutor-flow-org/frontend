import type { Schema } from "@/shared/api/schema";
import type { TeacherWorkItem, TestReviewInput } from "../../api/works";
import { teacherRoutes } from "@/config/routes";

export const tabs = { pending: "На проверку", ready: "К публикации", published: "Опубликовано" };
export type Stage = keyof typeof tabs;
export type Status = Schema<"ReviewStatus">;
export type Entry = {
  work: string;
  item?: Status;
  name: string;
  title: string;
  due: string | null;
  stage: Stage;
};
export function stageOf(row: Status): Stage {
  return row.published ? "published" : row.graded === row.total ? "ready" : "pending";
}
export function queue(works: Schema<"ReviewQueueWork">[], names: Map<string, string>) {
  const rows: Entry[] = [];
  for (const work of works) {
    const base = {
      work: work.id,
      name: names.get(work.card_id) ?? "Ученик",
      title: work.title,
      due: work.due_at,
    };
    // Пока сервер прежней версии возвращает только назначения, доступ к деталям сохраняется.
    if (!work.reviews) {
      rows.push({ ...base, stage: "pending" });
      continue;
    }
    for (const item of work.reviews) rows.push({ ...base, item, stage: stageOf(item) });
  }
  const time = (e: Entry) => (e.item ? Date.parse(e.item.submitted_at) : 0);
  return rows.sort((a, b) => time(a) - time(b));
}
export function link(work: string, item?: string) {
  const params = new URLSearchParams({ work });
  if (item) params.set("item", item);
  return teacherRoutes.review + "?" + params.toString();
}
export type Submitted = TeacherWorkItem & {
  test: NonNullable<TeacherWorkItem["test"]>;
  submission: NonNullable<TeacherWorkItem["submission"]>;
};
export function submitted(item: TeacherWorkItem): item is Submitted {
  return !!item.test && !!item.submission;
}
export type Draft = {
  points: Record<string, number>;
  notes: Record<string, string>;
  topics: Record<string, string>;
  comment: string;
};
export function draftOf(item: TeacherWorkItem): Draft {
  const r = item.review;
  return {
    points: r?.manual_points ?? {},
    notes: r?.comments ?? {},
    topics: r?.topics ?? {},
    comment: r?.comment ?? "",
  };
}
export function command(draft: Draft, revision: number, publish: boolean): TestReviewInput {
  return {
    manual_points: draft.points,
    comments: draft.notes,
    topics: draft.topics,
    comment: draft.comment.trim() || null,
    revision,
    publish,
  };
}
export function marks(item: Submitted, draft: Draft) {
  const { answers, question_order, automatic_points } = item.submission;
  const questions = new Map(item.test.items.map((q) => [q.id, q]));
  return question_order.map((id) => {
    const spec = questions.get(id);
    if (!spec) throw Error("Некорректный порядок заданий");
    const skipped = !item.paper && answers[id] === undefined;
    const auto = item.paper ? undefined : skipped ? 0 : automatic_points[id];
    const override = draft.points[id];
    return { spec, auto, skipped, manual: override !== undefined, score: override ?? auto };
  });
}
export function totals(rows: ReturnType<typeof marks>) {
  const remaining = rows.filter((q) => q.score === undefined).length;
  return {
    remaining,
    graded: rows.length - remaining,
    earned: rows.reduce((sum, q) => sum + (q.score ?? 0), 0),
    max: rows.reduce((sum, q) => sum + q.spec.points, 0),
    manual: rows.filter((q) => q.manual).length,
  };
}
export function firstIndex(rows: ReturnType<typeof marks>, target: string | null) {
  const exact = rows.findIndex((q) => q.spec.id === target);
  return exact >= 0
    ? exact
    : Math.max(
        0,
        rows.findIndex((q) => q.score === undefined),
      );
}
export function nextIndex(rows: ReturnType<typeof marks>, current: number) {
  for (let step = 1; step < rows.length; step++) {
    const i = (current + step) % rows.length;
    if (rows[i]?.score === undefined) return i;
  }
  return null;
}
