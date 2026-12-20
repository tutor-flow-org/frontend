import type { TeacherWork } from "../../api/works";

export function batches(works: TeacherWork[]) {
  // У получателей одной выдачи могут индивидуально измениться сроки и состав.
  const groups = new Map<string, TeacherWork[]>();
  for (const work of works) {
    const key = JSON.stringify([
      work.batch_id || work.id,
      work.title,
      work.opens_at,
      work.due_at,
      !!work.cancelled_at,
      work.progress?.map((test) => [test.title, !!test.paper]),
    ]);
    const batch = groups.get(key);
    if (batch) batch.push(work);
    else groups.set(key, [work]);
  }
  return [...groups.values()].sort(
    ([a], [b]) => Date.parse(b!.created_at) - Date.parse(a!.created_at),
  );
}

export function progressOf(works: TeacherWork[], now: number) {
  const first = works[0]!;
  const items = works.flatMap((work) => work.progress ?? []);
  const paper = items.length > 0 && items.every((test) => test.paper);
  const kind = !items.length
    ? "Материал"
    : paper
      ? "На бумаге"
      : items.some((test) => test.paper)
        ? "Смешанная работа"
        : "Тест";
  const done = works.filter(
    (w) => w.progress?.length && w.progress.every((test) => test.submitted_at),
  ).length;
  const waiting = first.cancelled_at
    ? []
    : items.filter(
        (test) => test.submitted_at && (!test.published_at || test.has_unpublished_changes),
      );
  const pending = waiting.length;
  const base = {
    kind,
    done,
    pending,
    review: waiting[0]?.item_id ?? items.find((test) => test.published_at)?.item_id,
  };
  if (first.cancelled_at) return { ...base, review: undefined, status: "Отменена", tone: "gray" };
  if (pending) return { ...base, status: "Проверить (" + pending + ")", tone: "orange" };
  if (done === works.length) return { ...base, status: "Опубликовано", tone: "green" };
  if (Date.parse(first.opens_at) > now) return { ...base, status: "Запланировано", tone: "blue" };
  if (!items.length) return { ...base, status: "Отправлено", tone: "teal" };
  if (first.due_at && Date.parse(first.due_at) < now)
    return { ...base, status: "Не сдано", tone: "red" };
  if (items.some((test) => test.started || test.submitted_at))
    return { ...base, status: "В работе", tone: "violet" };
  return { ...base, status: "Выдано", tone: "blue" };
}
