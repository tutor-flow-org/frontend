import { Button as KitButton } from "@/shared/ui/kit/button";
import { useMemo, useState } from "react";
import { toScheduleLesson } from "../../features/scheduling/api/lessons";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { overviewRange, liveOverview } from "../../features/overview/model/live-overview";
import { overviewPresentation } from "../../features/overview/model/overview-presentation";
import { nowIn } from "../../shared/dates/zoned";
import { useSession } from "../../shared/cabinet/session/session-context";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { Button } from "../../shared/cabinet/ui/button";
import { useLiveSchedule } from "../../features/scheduling/ui/teacher/use-live-schedule";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { NewLessonSheet } from "../../features/scheduling/ui/teacher/new-lesson-sheet";
import { createStudentHref } from "../../features/students/ui/teacher/use-live-students-url";
import { LessonSheet } from "../../features/scheduling/ui/teacher/lesson-sheet";
import { livePeople } from "../../features/scheduling/ui/teacher/live-people";
import { MainHeading } from "../../features/overview/ui/main-heading";
import { OverviewHighlights } from "../../features/overview/ui/overview-highlights";
import { TodayCard } from "../../features/overview/ui/today-card";
import { AttentionCard } from "../../features/overview/ui/attention-card";
import { WeekCard } from "../../features/overview/ui/week-card";
import styles from "../../features/overview/ui/overview.module.css";

/** Прежняя композиция кабинета; данные и действия — через рабочие адаптеры. */
export function OverviewPage() {
  const { timezone, displayName } = useSession();
  const { today, now } = nowIn(timezone);
  const { state, retry, reload, apply } = useLiveSchedule(overviewRange(today), timezone);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newLessonDate, setNewLessonDate] = useState<string | null>(null);
  const ready = state.kind === "ready" ? state : null;
  const lessons = useMemo(
    () => new Map((ready?.lessons ?? []).map((lesson) => [lesson.id, lesson])),
    [ready?.lessons],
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
  const pending = liveOverview(scheduled, today, now).toMark;
  const selected = selectedId ? (lessons.get(selectedId) ?? null) : null;
  const activeCards = ready?.cards.filter((card) => card.status === "active") ?? [];
  const onboarding = cabinet.teacher.overview.live;
  return (
    <>
      <div className={styles.page}>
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
            <OverviewHighlights data={data} waiting={null} freeWindowsCount={null} />
            <div className={styles.columns}>
              <TodayCard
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
                personOf={(row) => {
                  const lesson = scheduled.find((lesson) => lesson.id === row.id)!;
                  return people.personOf(lesson);
                }}
              />
              <div className={styles.right}>
                <AttentionCard
                  items={data.attention}
                  onAction={() => setSelectedId(pending[0]?.id ?? null)}
                />
                <WeekCard week={data.week} today={today} showCapacity={false} />
              </div>
            </div>
            <details className="mt-5 rounded-2xl border bg-card p-4">
              <summary className="cursor-pointer font-bold">Подробнее</summary>
              <p>
                Показаны занятия из расписания. Проверка работ, финансовые показатели и
                опубликованные свободные окна подключаются отдельно.
              </p>
              {pending.map((lesson) => (
                <Button key={lesson.id} onClick={() => setSelectedId(lesson.id)}>
                  {people.personOf(lesson).name} · {lesson.date} · {lesson.start}
                </Button>
              ))}
            </details>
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
        onChanged={(lesson) => apply([lesson])}
        onConflict={() => void reload()}
      />
    </>
  );
}
