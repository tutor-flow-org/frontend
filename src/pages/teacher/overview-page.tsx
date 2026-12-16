import { Button as KitButton } from "@/shared/ui/kit/button";
import { useMemo, useState } from "react";
import {
  lessonsApi,
  toScheduleLesson,
  type LiveLesson,
} from "../../features/scheduling/api/lessons";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { overviewRange } from "../../features/overview/model/live-overview";
import { overviewPresentation } from "../../features/overview/model/overview-presentation";
import { useZonedNow } from "../../shared/dates/use-zoned-now";
import { addDays } from "../../shared/dates/dates";
import { zonedDayStart } from "../../shared/dates/zoned";
import { useSession } from "../../shared/cabinet/session/session-context";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { Button } from "../../shared/cabinet/ui/button";
import { useLiveSchedule } from "../../features/scheduling/ui/teacher/use-live-schedule";
import { NewLessonSheet } from "../../features/scheduling/ui/teacher/new-lesson-sheet";
import { createStudentHref } from "../../features/students/ui/teacher/use-live-students-url";
import { LessonSheet } from "../../features/scheduling/ui/teacher/lesson-sheet";
import { livePeople } from "../../features/scheduling/ui/teacher/live-people";
import { MainHeading } from "../../features/overview/ui/main-heading";
import { OverviewHighlights } from "../../features/overview/ui/overview-highlights";
import { TodayCard } from "../../features/overview/ui/today-card";
import { AttentionCard } from "../../features/overview/ui/attention-card";
import { WeekCard } from "../../features/overview/ui/week-card";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { teacherAvailability } from "../../features/scheduling/api/teacher-availability";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { teacherRoutes } from "../../config/routes";
import { lessonPayments } from "../../features/finance/api/lesson-payments";
import { worksApi } from "../../features/assignments/api/works";
import { whenLabel } from "../../features/scheduling/ui/teacher/lesson-panels";
import styles from "../../features/overview/ui/overview.module.css";

/** Привычная композиция; расписание, отметки и доступность читаются независимо. */
export function OverviewPage() {
  const { timezone, displayName } = useSession();
  const cache = useSessionCache();
  const { today, now } = useZonedNow(timezone);
  const range = overviewRange(today);
  const { state, retry, reload, apply } = useLiveSchedule(range, timezone);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newLessonDate, setNewLessonDate] = useState<string | null>(null);
  const [since, setSince] = useState("");
  const pendingFrom = since || range.from;
  const from = zonedDayStart(pendingFrom, timezone);
  const to = zonedDayStart(addDays(today, 1), timezone);
  const completion = useSessionQuery(keys.needsCompletion(from, to), (signal) =>
    lessonsApi.needsCompletion(from, to, signal),
  );
  const publications = useSessionQuery(keys.publications, teacherAvailability.list);
  const bookings = useSessionQuery(keys.bookings, teacherAvailability.bookings);
  const unpaid = useSessionQuery(keys.unpaidLessonCount, lessonPayments.outstandingCount);
  const reviews = useSessionQuery(keys.workReviews(true, null), (signal) =>
    worksApi.reviewQueue(true, null, signal),
  );
  const waiting = reviews.data
    ? reviews.data.next_after
      ? `${reviews.data.items.length}+`
      : reviews.data.items.length
    : null;
  const ready = state.kind === "ready" ? state : null;
  const lessons = useMemo(
    () =>
      new Map(
        [...(completion.data ?? []), ...(ready?.lessons ?? [])].map((lesson) => [
          lesson.id,
          lesson,
        ]),
      ),
    [ready?.lessons, completion.data],
  );
  const cards = useMemo(
    () => new Map((ready?.cards ?? []).map((card) => [card.id, card])),
    [ready?.cards],
  );
  const people = useMemo(() => livePeople(lessons, cards), [lessons, cards]);
  const scheduled = useMemo(
    () => (ready?.lessons ?? []).map((lesson) => toScheduleLesson(lesson, timezone)),
    [ready?.lessons, timezone],
  );
  const data = overviewPresentation(scheduled, today, now, displayName);
  const pending = completion.data ?? [];
  const attention = pending.map((lesson) => ({
    id: lesson.id,
    kind: "lesson" as const,
    title: people.personOf(toScheduleLesson(lesson, timezone)).name,
    note: `${whenLabel(lesson.startsAt, timezone)} · ${lesson.durationMinutes} мин`,
    actionLabel: "Отметить",
  }));
  const selected = selectedId ? (lessons.get(selectedId) ?? null) : null;
  const activeCards = ready?.cards.filter((card) => card.status === "active") ?? [];
  const onboarding = cabinet.teacher.overview.live;
  const activePublications = publications.data?.filter((item) => item.active).length ?? null;
  const pendingBookings = bookings.data?.filter((item) => item.state === "pending");
  return (
    <>
      <div className={`${styles.page} ${styles.dashboard}`}>
        <MainHeading today={today} />
        {state.kind === "loading" ? (
          <StatusPanel tone="loading" title={cabinet.teacher.schedule.live.loading} />
        ) : state.kind === "failed" ? (
          <StatusPanel
            tone="error"
            title={cabinet.teacher.schedule.live.failed}
            action={<Button onClick={retry}>Повторить</Button>}
          />
        ) : (
          <>
            {activeCards.length === 0 ? (
              <StatusPanel
                title={onboarding.firstTitle}
                text={onboarding.firstText}
                action={
                  <KitButton asChild>
                    <CabinetLink href={createStudentHref}>{onboarding.firstAction}</CabinetLink>
                  </KitButton>
                }
              />
            ) : scheduled.length === 0 ? (
              <StatusPanel
                title={onboarding.firstLessonTitle}
                action={
                  <Button variant="primary" onClick={() => setNewLessonDate(today)}>
                    {onboarding.firstLessonAction}
                  </Button>
                }
              />
            ) : null}
            <OverviewHighlights
              data={data}
              waiting={waiting}
              publicationCount={activePublications}
              unpaidCount={unpaid.data?.count ?? null}
              loading={{
                reviews: reviews.isPending,
                publications: publications.isPending,
                payments: unpaid.isPending,
              }}
              illustrated
            />
            <div className={styles.columns}>
              <TodayCard
                showIcon
                lessons={{ today: data.today, tomorrow: data.tomorrow }}
                today={today}
                freeWindows={[]}
                markedIds={(ready?.lessons ?? [])
                  .filter((lesson) => lesson.status === "completed" || lesson.status === "no_show")
                  .map((lesson) => lesson.id)}
                joinLabel="Подробнее"
                onOpen={setSelectedId}
                onMark={setSelectedId}
                onJoin={setSelectedId}
                personOf={(row) =>
                  people.personOf(toScheduleLesson(lessons.get(row.id)!, timezone))
                }
              />
              <div className={styles.right}>
                {completion.isError ? (
                  <StatusPanel
                    tone="error"
                    title="Не удалось загрузить занятия без результата"
                    action={<Button onClick={() => void completion.refetch()}>Повторить</Button>}
                  />
                ) : completion.isPending ? (
                  <StatusPanel tone="loading" title="Проверяем неотмеченные занятия…" />
                ) : (
                  <AttentionCard
                    showIcon
                    items={attention}
                    onAction={(item) => setSelectedId(item.id ?? null)}
                  />
                )}
                <WeekCard week={data.week} today={today} showCapacity={false} showIcon />
              </div>
            </div>
            <CabinetDetails title="Подробнее: отметки и запись на занятия">
              <section className="grid gap-3" aria-label="Занятия без результата">
                <h2 className="text-lg font-bold">
                  Без отметки: {completion.data ? pending.length : "—"}
                </h2>
                <label className="grid w-fit gap-1 text-sm font-bold">
                  Показывать с даты
                  <input
                    type="date"
                    className="rounded-xl border bg-card p-2"
                    value={pendingFrom}
                    min={addDays(today, -61)}
                    max={today}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value >= addDays(today, -61) && value <= today) setSince(value);
                    }}
                  />
                </label>
                <p className="text-sm text-muted-foreground">
                  Закончившиеся занятия без результата за выбранный период. Проведение не отмечается
                  автоматически.
                </p>
                {pending.map((lesson) => (
                  <Button
                    className="h-auto min-h-10 max-w-full whitespace-normal text-left"
                    key={lesson.id}
                    onClick={() => setSelectedId(lesson.id)}
                  >
                    {people.personOf(toScheduleLesson(lesson, timezone)).name} ·{" "}
                    {whenLabel(lesson.startsAt, timezone)}
                  </Button>
                ))}
              </section>
              <section className="grid gap-2" aria-label="Запись на занятия">
                <h2 className="text-lg font-bold">Запись на занятия</h2>
                {publications.isError ? (
                  <p role="alert">
                    {describeError(publications.error)}{" "}
                    <Button onClick={() => void publications.refetch()}>
                      Повторить доступные часы
                    </Button>
                  </p>
                ) : (
                  <p>Активных публикаций: {activePublications ?? "загружаем…"}</p>
                )}
                {bookings.isError ? (
                  <p role="alert">
                    {describeError(bookings.error)}{" "}
                    <Button onClick={() => void bookings.refetch()}>Повторить заявки</Button>
                  </p>
                ) : (
                  <p>Заявок ожидают решения: {pendingBookings?.length ?? "загружаем…"}</p>
                )}
                <CabinetLink href={`${teacherRoutes.schedule}#teacher-availability`}>
                  Настроить часы и разобрать заявки
                </CabinetLink>
                <p className="text-sm text-muted-foreground">
                  Публикации — ваши предложения времени для записи. Это не число свободных слотов:
                  они зависят от получателя, занятости и правил записи.
                </p>
              </section>
            </CabinetDetails>
          </>
        )}
      </div>
      <NewLessonSheet
        seed={newLessonDate ? { date: newLessonDate } : null}
        cards={activeCards}
        timeZone={timezone}
        onClose={() => setNewLessonDate(null)}
        onCreated={(created) => {
          setNewLessonDate(null);
          apply(created);
        }}
      />
      <LessonSheet
        lesson={selected}
        card={selected ? (cards.get(selected.cardId) ?? null) : null}
        timeZone={timezone}
        onClose={() => setSelectedId(null)}
        onChanged={(lesson) => {
          void cache.set<LiveLesson[]>(keys.needsCompletion(from, to), (old) =>
            old?.filter((item) => item.id !== lesson.id),
          );
          apply([lesson]);
          if (lesson.startsAt < from || lesson.startsAt >= to) setSelectedId(null);
        }}
        onConflict={() => void reload()}
      />
    </>
  );
}
