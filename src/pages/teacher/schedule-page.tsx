import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { CloudSlash as PhCloudSlash } from "@phosphor-icons/react";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toScheduleLesson, type LiveLesson } from "../../features/scheduling/api/lessons";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import type { ScheduleData } from "../../shared/cabinet/model/types";
import { cardColor } from "../../shared/cabinet/model/card-color";
import {
  filterLessons,
  lessonsBetween,
  type LessonFilters,
} from "../../features/scheduling/model/lessons";
import { initialsOf } from "../../features/students/model/new-student";
import { workHoursFor } from "../../features/scheduling/model/schedule-layout";
import { viewRange } from "../../features/scheduling/model/schedule-range";
import { nowIn } from "../../shared/dates/zoned";
import { useSession } from "../../shared/cabinet/session/session-context";
import { Button } from "../../shared/cabinet/ui/button";
import { EmptyState } from "../../shared/cabinet/ui/empty-state";
import { DayView } from "../../features/scheduling/ui/day-view";
import { ListView } from "../../features/scheduling/ui/list-view";
import { MonthView } from "../../features/scheduling/ui/month-view";
import { ScheduleFilters } from "../../features/scheduling/ui/schedule-filters";
import { ScheduleHeader } from "../../features/scheduling/ui/schedule-header";
import { SchedulePeopleContext } from "../../features/scheduling/ui/schedule-people";
import { useScheduleUrl } from "../../features/scheduling/ui/use-schedule-url";
import { WeekView } from "../../features/scheduling/ui/week-view";
import { LessonSheet } from "../../features/scheduling/ui/teacher/lesson-sheet";
import {
  NewLessonSheet,
  type LiveLessonSeed,
} from "../../features/scheduling/ui/teacher/new-lesson-sheet";
import { livePeople } from "../../features/scheduling/ui/teacher/live-people";
import { CalendarBlocks } from "../../features/scheduling/ui/teacher/calendar-blocks";
import { TeacherAvailability } from "../../features/scheduling/ui/teacher/teacher-availability";
import { calendarBlocksApi } from "../../features/scheduling/api/calendar-blocks";
import { calendarBusy } from "../../features/scheduling/model/calendar-busy";
import { CalendarBusyList } from "../../features/scheduling/ui/calendar-busy-list";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { useLiveSchedule } from "../../features/scheduling/ui/teacher/use-live-schedule";

const text = cabinet.teacher.schedule;
const noFilters: LessonFilters = { studentId: null, type: null };
/** Базовая сетка дня рабочей сборки; уроки вне её расширяют сетку. */
const BASE_HOURS = { start: "09:00", end: "21:00", minFreeWindowMin: 90 };

/** Расписание рабочей сборки: те же виды, что в демо, но уроки и действия — по API lessons. */
export function SchedulePage() {
  const { timezone } = useSession();
  const { today, now } = nowIn(timezone);
  const { view, date, go } = useScheduleUrl(today);
  const range = viewRange(view, date);
  const { state, reload, retry, apply } = useLiveSchedule(range, timezone);
  const blockQuery = useSessionQuery(keys.calendarBlocks, calendarBlocksApi.list);
  const busy = calendarBusy(blockQuery.data ?? [], timezone, range);
  const [filters, setFilters] = useState<LessonFilters>(noFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newLesson, setNewLesson] = useState<LiveLessonSeed | null>(null);

  const ready = state.kind === "ready" ? state : null;
  const lessonsById = useMemo(
    () => new Map((ready?.lessons ?? []).map((lesson) => [lesson.id, lesson])),
    [ready?.lessons],
  );
  const cardsById = useMemo(
    () => new Map((ready?.cards ?? []).map((card) => [card.id, card])),
    [ready?.cards],
  );
  const people = useMemo(() => livePeople(lessonsById, cardsById), [lessonsById, cardsById]);
  const scheduleLessons = useMemo(
    () => (ready?.lessons ?? []).map((lesson) => toScheduleLesson(lesson, timezone)),
    [ready?.lessons, timezone],
  );
  const lessons = useMemo(
    () => filterLessons(scheduleLessons, filters),
    [scheduleLessons, filters],
  );

  const work = workHoursFor(BASE_HOURS, [
    ...scheduleLessons,
    ...busy.map((period) => ({
      id: period.id,
      date: period.date,
      start: period.start,
      durationMin: period.gridDurationMin,
      studentId: "",
      type: "individual" as const,
      recurring: false,
    })),
  ]);
  const data: ScheduleData = { today, now, work, lessons: scheduleLessons, showFreeWindows: false };
  const lessonCount = lessonsBetween(lessons, range.from, range.to).filter(
    (lesson) => lesson.status !== "cancelled",
  ).length;
  const filterStudents = (ready?.cards ?? [])
    .filter((card) => card.status === "active")
    .map((card) => ({
      id: card.id,
      name: card.name,
      initials: initialsOf(card.name),
      color: cardColor(card.id),
    }));

  const openNew = (seed: Omit<LiveLessonSeed, "cardId">) =>
    setNewLesson({ ...seed, cardId: filters.studentId ?? undefined });
  const onCreated = (created: LiveLesson[]) => {
    setNewLesson(null);
    apply(created);
    const first = created[0];
    if (first) go({ date: toScheduleLesson(first, timezone).date });
  };

  const body = () => {
    if (state.kind === "loading") {
      return (
        <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
          {text.live.loading}
        </p>
      );
    }
    if (state.kind === "failed")
      return (
        <EmptyState
          icon={PhCloudSlash}
          title={text.live.failed}
          action={<Button onClick={retry}>{text.live.retry}</Button>}
        />
      );
    const open = (lesson: { id: string }) => setSelectedId(lesson.id);
    return (
      <>
        {view === "week" && (
          <WeekView
            data={data}
            lessons={lessons}
            date={date}
            onOpen={open}
            onCreate={(day, start) => openNew({ date: day, start })}
            busy={busy}
          />
        )}
        {view === "day" && <DayView data={data} lessons={lessons} date={date} onOpen={open} />}
        {view === "month" && (
          <MonthView
            lessons={lessons}
            date={date}
            today={today}
            onPick={(next) => go({ view: "day", date: next })}
            busy={busy}
          />
        )}
        {view === "list" && (
          <ListView
            data={data}
            lessons={lessonsBetween(lessons, range.from, range.to)}
            filtered={filters.studentId !== null}
            onOpen={open}
          />
        )}
      </>
    );
  };

  const selected = selectedId ? (lessonsById.get(selectedId) ?? null) : null;

  return (
    <SchedulePeopleContext.Provider value={people}>
      <ScheduleHeader
        view={view}
        date={date}
        today={today}
        onChange={go}
        onAdd={() => openNew({ date })}
      />
      <ScheduleFilters
        students={filterStudents}
        lessonTypes={["individual", "group"]}
        filters={filters}
        summary={`${lessonCount} ${text.summaryLessons(lessonCount)}`}
        lessonCount={lessonCount}
        onFilters={setFilters}
      />
      {blockQuery.isError && (
        <p role="alert" className="my-3 text-sm text-destructive">
          Личную занятость не удалось загрузить.{" "}
          <Button disabled={blockQuery.isFetching} onClick={() => void blockQuery.refetch()}>
            Повторить загрузку занятости
          </Button>
        </p>
      )}
      {(view === "day" || view === "list") && <CalendarBusyList periods={busy} />}
      {body()}
      <CabinetDetails title="Подробнее: личные блоки и запись">
        <CalendarBlocks timezone={timezone} />
        <div className="m-4">
          <TeacherAvailability timezone={timezone} />
        </div>
      </CabinetDetails>
      <Button
        variant="primary"
        icon={Plus}
        className="fixed right-4 bottom-4 z-40 h-12 rounded-full px-5 shadow-lg min-[521px]:hidden"
        onClick={() => openNew({ date })}
      >
        {text.addLesson}
      </Button>
      <LessonSheet
        lesson={selected}
        card={selected ? (cardsById.get(selected.cardId) ?? null) : null}
        timeZone={timezone}
        onClose={() => setSelectedId(null)}
        onChanged={(lesson) => apply([lesson])}
        onConflict={() => void reload()}
      />
      <NewLessonSheet
        seed={newLesson}
        cards={ready?.cards ?? []}
        timeZone={timezone}
        onClose={() => setNewLesson(null)}
        onCreated={onCreated}
      />
    </SchedulePeopleContext.Provider>
  );
}
