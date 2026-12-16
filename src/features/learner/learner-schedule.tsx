import { useZonedNow } from "../../shared/dates/use-zoned-now";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { useAccountIdentity } from "../identity/auth/use-account";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { type CabinetCard, type CabinetRole } from "../students/api/students";
import {
  participantSchedule,
  type LessonState,
  type OwnLesson,
} from "../scheduling/api/participant-schedule";
import { LessonActions } from "./schedule/lesson-actions";
import { AvailabilityPanel } from "./schedule/availability-panel";
import { lessonsText } from "../scheduling/content/lessons.ru";
import { addDays, formatLongDay } from "../../shared/dates/dates";
import { zonedParts, zonedDayStart } from "../../shared/dates/zoned";
import { Button } from "../../shared/cabinet/ui/button";
import { learner } from "./learner.ru";
import { describeError } from "../../shared/api/client";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";

const text = lessonsText;
export function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
}
export function familyState(lesson: LessonState, nowMs: number): string {
  if (lesson.cancelled || lesson.participation_cancelled) return text.outcome.cancelled;
  if (lesson.outcome === "held") return text.outcome.completed;
  if (lesson.outcome === "not_held") return learner.schedule.notHeld;
  return Date.parse(lesson.starts_at) + lesson.duration_minutes * 60_000 <= nowMs
    ? text.noMarkYet
    : text.outcome.scheduled;
}
export async function listOwnLessons(
  role: CabinetRole,
  cardIds: string[],
  from: string,
  to: string,
  signal?: AbortSignal,
) {
  const pages = await Promise.all(
    cardIds.map((id) => participantSchedule.lessons(role, id, from, to, signal)),
  );
  return pages.flat().sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

function LessonEntry({
  role,
  lesson,
  card,
  timezone,
  now,
}: {
  role: CabinetRole;
  lesson: OwnLesson;
  card: CabinetCard | undefined;
  timezone: string;
  now: number;
}) {
  const cache = useSessionCache();
  const account = useAccountIdentity();
  const start = zonedParts(lesson.starts_at, timezone);
  return (
    <>
      <b>
        {formatLongDay(start.date)} · {start.time}
      </b>
      <span className="break-words">
        {lesson.title || lesson.subject || learner.schedule.lesson} · {card?.name} ·{" "}
        {learner.schedule.duration(lesson.duration_minutes)}
      </span>
      <span className="text-sm text-muted-foreground">{familyState(lesson, now)}</span>
      <LessonActions
        role={role}
        lesson={lesson}
        zone={timezone}
        accountId={account.data?.id ?? null}
        now={now}
        canManageSchedule={card?.canManageSchedule === true}
        onChanged={() =>
          cache.invalidate(keys.learnerSchedule(role), keys.learnerCards(role), keys.schedule)
        }
      />
    </>
  );
}

export function LearnerLesson({
  role,
  card,
  lessonId,
  timezone,
}: {
  role: CabinetRole;
  card: CabinetCard;
  lessonId: string;
  timezone: string;
}) {
  const { instant } = useZonedNow(timezone);
  const lesson = useSessionQuery(keys.ownLesson(role, card.id, lessonId), (signal) =>
    participantSchedule.lesson(role, card.id, lessonId, signal),
  );
  if (lesson.error)
    return (
      <StatusPanel
        tone="error"
        title="Не удалось открыть урок"
        text={describeError(lesson.error)}
        action={<Button onClick={() => void lesson.refetch()}>{learner.retry}</Button>}
      />
    );
  if (!lesson.data) return <StatusPanel tone="loading" title="Загружаем урок…" />;
  return (
    <section className="grid gap-2 rounded-2xl border bg-card p-4" aria-label="Урок">
      <LessonEntry role={role} lesson={lesson.data} card={card} timezone={timezone} now={instant} />
    </section>
  );
}

export function LearnerSchedule({
  role,
  cards,
  timezone,
}: {
  role: CabinetRole;
  cards: CabinetCard[];
  timezone: string;
}) {
  const { today, instant: nowMs } = useZonedNow(timezone);
  const [week, setWeek] = useState(() => mondayOf(today));
  const cache = useSessionCache();
  const ids = cards.map((card) => card.id);
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const from = zonedDayStart(week, timezone);
  const to = zonedDayStart(addDays(week, 7), timezone);
  const lessons = useSessionQuery(keys.ownLessons(role, ids, from, to), (signal) =>
    listOwnLessons(role, ids, from, to, signal),
  );
  const onChanged = () =>
    cache.invalidate(keys.learnerSchedule(role), keys.learnerCards(role), keys.schedule);

  return (
    <section className="grid gap-3" aria-label={text.family.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 font-[family-name:var(--font-display)] text-lg font-black">
          {text.family.title}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            aria-label={text.family.prev}
            onClick={() => {
              setWeek(addDays(week, -7));
            }}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <Button
            onClick={() => {
              setWeek(mondayOf(today));
            }}
          >
            {text.family.current}
          </Button>
          <Button
            aria-label={text.family.next}
            onClick={() => {
              setWeek(addDays(week, 7));
            }}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {formatLongDay(week)} — {formatLongDay(addDays(week, 6))} · {timezone}
      </p>
      {lessons.isPending && <p role="status">{learner.loading}</p>}
      {lessons.isError && (
        <div>
          <p role="alert">{learner.failed}</p>
          <Button onClick={() => void lessons.refetch()}>{learner.retry}</Button>
        </div>
      )}
      {lessons.data &&
        !lessons.isError &&
        (lessons.data.length === 0 ? (
          <p>{text.family.empty}</p>
        ) : (
          <ol className="m-0 grid list-none gap-2 p-0">
            {lessons.data.map((lesson) => (
              <li
                key={`${lesson.card_id}:${lesson.id}`}
                className="grid gap-1 rounded-2xl border bg-card p-4"
              >
                <LessonEntry
                  role={role}
                  lesson={lesson}
                  card={cardsById.get(lesson.card_id)}
                  timezone={timezone}
                  now={nowMs}
                />
              </li>
            ))}
          </ol>
        ))}
      {cards.map((card) => (
        <div
          key={`${role}:${card.id}:${week}`}
          className="grid gap-2 rounded-2xl border bg-card p-4"
        >
          <b>{card.name}</b>
          {card.canManageSchedule ? (
            <AvailabilityPanel
              role={role}
              cardId={card.id}
              zone={timezone}
              from={from}
              to={to}
              onChanged={onChanged}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {card.archived ? learner.cards.archived : "Расписание доступно для просмотра."}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
