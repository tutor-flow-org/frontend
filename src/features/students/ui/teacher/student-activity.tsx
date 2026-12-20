import { LearningHistory } from "./learning-history";
import { workContextHref } from "../../../assignments/ui/works/work-context";
import { useState } from "react";
import { lessonsApi, type LiveLesson } from "../../../scheduling/api/lessons";
import { worksApi } from "../../../assignments/api/works";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { teacherRoutes } from "../../../../config/routes";
import { nowIn, zonedToUtc } from "../../../../shared/dates/zoned";
import { Button } from "../../../../shared/cabinet/ui/button";
import { CabinetLink } from "../../../../shared/cabinet/ui/cabinet-link";
import styles from "../profile/overview.module.css";

/** Данные загружаются только при открытии соответствующей вкладки. */
export function StudentActivity({
  cardId,
  kind,
  timeZone,
  onOpenLesson,
}: {
  cardId: string;
  kind: "lessons" | "tasks";
  timeZone: string;
  onOpenLesson: (lesson: LiveLesson) => void;
}) {
  const [month, setMonth] = useState(() => nowIn(timeZone).today.slice(0, 7));
  const [year, value] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year!, value!, 1)).toISOString().slice(0, 10);
  const from = zonedToUtc(`${month}-01`, "00:00", timeZone);
  const to = zonedToUtc(next, "00:00", timeZone);
  const lessonQuery = useSessionQuery(
    keys.lessons(from, to),
    (signal) => lessonsApi.list(from, to, signal),
    kind === "lessons",
  );
  const workQuery = useSessionQuery(
    keys.workList({ card_id: cardId }),
    (signal) => worksApi.list({ card_id: cardId }, signal),
    kind === "tasks",
  );
  const query = kind === "lessons" ? lessonQuery : workQuery;
  const lessons = (lessonQuery.data ?? []).filter(
    (lesson) =>
      lesson.cardId === cardId || lesson.participants?.some((item) => item.card_id === cardId),
  );
  const works = workQuery.data ?? [];
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(new Date(date));
  return (
    <section className={styles.card}>
      <header className={styles.cardHeader}>
        <h3>{kind === "lessons" ? "Уроки ученика" : "Выданные задания"}</h3>
        {kind === "lessons" && (
          <label className="flex items-center gap-2 text-sm font-bold">
            Месяц
            <input
              type="month"
              value={month}
              className="rounded-xl border bg-card px-3 py-2"
              onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value);
              }}
            />
          </label>
        )}
      </header>
      {query.isPending && <p role="status">Загрузка…</p>}
      {query.isError && (
        <div role="alert">
          <p>{describeError(query.error)}</p>
          <Button disabled={query.isFetching} onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      {query.isSuccess && (
        <>
          {kind === "lessons" &&
            (lessons.length ? (
              <ul className="m-0 grid list-none gap-3 p-0">
                {lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      className="grid w-full gap-1 rounded-xl border bg-card p-4 text-left hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring"
                      onClick={() => onOpenLesson(lesson)}
                    >
                      <LessonState lesson={lesson} cardId={cardId} />
                      <strong>{lesson.title || "Урок"}</strong>
                      <span>
                        {formatDate(lesson.startsAt)}, {lesson.durationMinutes} мин
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>В этом месяце занятий нет.</p>
            ))}
          {kind === "tasks" &&
            (works.length ? (
              <LearningHistory works={works} date={formatDate} />
            ) : (
              <p>Выданных заданий пока нет.</p>
            ))}
        </>
      )}
      {kind === "tasks" && (
        <CabinetLink
          className="mt-3 font-bold text-primary underline"
          href={workContextHref({ cardId })}
        >
          Назначить работу ученику
        </CabinetLink>
      )}
      <CabinetLink
        className="mt-4 w-fit font-bold text-[var(--color-blue)] underline"
        href={kind === "lessons" ? teacherRoutes.schedule : teacherRoutes.works}
      >
        {kind === "lessons" ? "Открыть расписание" : "Открыть выданные работы"}
      </CabinetLink>
    </section>
  );
}

function LessonState({ lesson, cardId }: { lesson: LiveLesson; cardId: string }) {
  const participant = lesson.participants?.find((p) => p.card_id === cardId);
  const check = lesson.version > 1 && lesson.status === "scheduled" && !participant?.cancelled;
  const history = useSessionQuery(
    keys.lessonHistory(lesson.id),
    (signal) => lessonsApi.history(lesson.id, signal),
    check,
  );
  const moved =
    check &&
    history.data?.some(
      (row) =>
        row.after?.starts_at && Date.parse(row.after.starts_at) !== Date.parse(lesson.startsAt),
    );
  const state = participant?.cancelled
    ? "Отменён для ученика"
    : moved
      ? "Перенесён"
      : check && history.isError
        ? "Планируется, история недоступна"
        : check && history.isPending
          ? "Уточняем время…"
          : {
              scheduled: "Запланирован",
              completed: "Проведён",
              cancelled: "Отменён",
              no_show: "Не состоялся",
            }[lesson.status];
  return (
    <span className="text-sm">
      {state}
      <span className="block">
        {participant?.attendance === "present"
          ? "Присутствовал"
          : participant?.attendance === "absent"
            ? "Отсутствовал"
            : "Нет отметки"}
      </span>
    </span>
  );
}
