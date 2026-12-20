import { type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Globe } from "lucide-react";
import { navigate, useSearch } from "@/app/router";
import { studentRoutes } from "@/config/routes";
import { selfBookingEnabled } from "@/config/env";
import { describeError } from "@/shared/api/client";
import { useSessionQuery, useSessionCache } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { Button } from "@/shared/cabinet/ui/button";
import { StatusPanel } from "@/shared/cabinet/ui/status-panel";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import { addDays, formatRange, weekDates } from "@/shared/dates/dates";
import { timezoneLabel } from "@/shared/dates/instant";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { zonedDayStart, zonedParts } from "@/shared/dates/zoned";
import type { CabinetCard } from "@/features/students/api/students";
import type { StudentWork } from "@/features/assignments/api/works";
import { participantSchedule } from "@/features/scheduling/api/participant-schedule";
import { listOwnLessons } from "../learner-schedule";
import { AvailabilityPanel } from "./availability-panel";
import { selectedEntry, timetableEntry, validDay, type Entry } from "./timetable";
import { DayPlan, DayStrip, Reminder, WeekPlan } from "./timetable-views";
import styles from "./timetable.module.css";

type Props = {
  cards: CabinetCard[];
  timezone: string;
  works: StudentWork[];
  worksStatus: ReactNode;
};

export function StudentSchedule({ cards, timezone, works, worksStatus }: Props) {
  const { today, instant, now } = useZonedNow(timezone);
  const search = new URLSearchParams(useSearch());
  const cardId = search.get("card");
  const lessonId = search.get("lesson");
  const filter = lessonId ? null : cardId;
  const active = cards.filter((c) => !c.archived && (!filter || filter === c.id));
  const ids = active.map((c) => c.id);
  const cache = useSessionCache();
  const onChanged = () =>
    cache.invalidate(keys.learnerSchedule("student"), keys.learnerCards("student"), keys.schedule);
  // Урок из уведомления или с главной может попасть в другую неделю.
  const direct = !!(cardId && lessonId && ids.includes(cardId));
  const detail = useSessionQuery(
    keys.ownLesson("student", cardId ?? "", lessonId ?? ""),
    (signal) => participantSchedule.lesson("student", cardId!, lessonId!, signal),
    direct,
  );
  const target = direct && detail.data ? zonedParts(detail.data.starts_at, timezone).date : null;
  const anchor = target ?? validDay(search.get("date")) ?? today;
  const dates = weekDates(anchor);
  const first = dates[0]!,
    last = dates[6]!;
  const from = zonedDayStart(first, timezone),
    to = zonedDayStart(addDays(last, 1), timezone);
  const week = search.get("view") === "week";
  const lessons = useSessionQuery(
    keys.ownLessons("student", ids, from, to),
    (signal) => listOwnLessons("student", ids, from, to, signal),
    ids.length > 0 && (!direct || !!target),
  );
  const cardsById = new Map(active.map((c) => [c.id, c]));
  const entries = (lessons.data ?? []).flatMap((l) => {
    const card = cardsById.get(l.card_id);
    return card ? [timetableEntry(l, card, timezone, instant)] : [];
  });
  const days = dates.map((date) => ({ date, entries: entries.filter((e) => e.date === date) }));
  const day = days.find((d) => d.date === anchor)!;
  const selected = selectedEntry(
    day.entries,
    direct ? cardId + ":" + lessonId : search.get("selected"),
  );
  const go = (date: string, showWeek: boolean, entry?: Entry) => {
    const params = new URLSearchParams(search);
    params.delete("lesson");
    if (!filter) params.delete("card");
    params.set("date", date);
    if (entry) params.set("selected", entry.key);
    else params.delete("selected");
    if (showWeek) params.set("view", "week");
    else params.delete("view");
    navigate(studentRoutes.schedule + "?" + params + window.location.hash, { scroll: false });
  };
  const open = (entry: Entry) => {
    go(entry.date, false, entry);
    requestAnimationFrame(() => document.getElementById("student-lesson")?.focus());
  };
  const error = direct && detail.isError ? detail : lessons.isError ? lessons : null;
  const pending = entries.filter((e) => e.reply && (week || e.key !== selected?.key));
  return (
    <section className={styles.root} aria-label="Расписание">
      <div className={styles.heading}>
        <h1>Расписание</h1>
        <span className={styles.zone}>
          <Globe size={16} aria-hidden />
          {timezoneLabel(timezone, from, new Date(Date.parse(to) - 1).toISOString())}
        </span>
      </div>
      {(filter || lessonId) && (
        <CabinetLink className={styles.back} href={studentRoutes.schedule}>
          {filter ? "Расписание всех подключений" : "К текущему расписанию"}
        </CabinetLink>
      )}
      {!ids.length ? (
        <StatusPanel
          title={
            cards.length
              ? "Нет активных подключений для просмотра расписания."
              : "Карточек пока нет"
          }
          text="Прими приглашение преподавателя, чтобы здесь появились занятия."
        />
      ) : (
        <>
          <div className={styles.panel}>
            <div className={styles.toolbar}>
              <h2 aria-live="polite">
                {formatRange(first, last)}
                {last.slice(0, 4) !== today.slice(0, 4) && " " + last.slice(0, 4)}
              </h2>
              <div className={styles.switcher}>
                <Tabs
                  label="Вид расписания"
                  selectedId={week ? "week" : "day"}
                  onSelect={(id) => go(anchor, id === "week", selected)}
                  items={[
                    { id: "day", label: "План на день" },
                    { id: "week", label: "Вся неделя" },
                  ]}
                />
              </div>
              <div className={styles.arrows}>
                <Button aria-label="Предыдущая неделя" onClick={() => go(addDays(first, -7), week)}>
                  <ChevronLeft aria-hidden />
                </Button>
                <Button onClick={() => go(today, week)}>Сегодня</Button>
                <Button aria-label="Следующая неделя" onClick={() => go(addDays(first, 7), week)}>
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
            {!week && (
              <DayStrip
                days={days}
                today={today}
                current={anchor}
                pick={(date) => go(date, false)}
              />
            )}
          </div>
          {error ? (
            <StatusPanel
              tone="error"
              title="Не удалось загрузить расписание"
              text={describeError(error.error)}
              action={
                <Button loading={error.isFetching} onClick={() => void error.refetch()}>
                  Повторить
                </Button>
              }
            />
          ) : !lessons.data || (direct && !target) ? (
            <StatusPanel tone="loading" title="Загружаем расписание…" />
          ) : lessonId &&
            (!direct || selected?.lesson.id !== lessonId || selected.card.id !== cardId) ? (
            <StatusPanel
              title="Занятие недоступно"
              action={<Button onClick={() => go(anchor, false)}>К расписанию</Button>}
            />
          ) : (
            <>
              {week ? (
                <>
                  {entries.length ? (
                    <WeekPlan
                      days={days}
                      today={today}
                      now={now}
                      open={open}
                      pick={(date) => go(date, false)}
                    />
                  ) : (
                    <StatusPanel title="На этой неделе занятий нет." />
                  )}
                  <Reminder entries={pending} open={open} />
                </>
              ) : (
                <DayPlan
                  day={day}
                  today={today}
                  selected={selected}
                  open={open}
                  pending={pending}
                  next={entries.find((e) => e.date > anchor && e.active)}
                  emptyWeek={!entries.length}
                  zone={timezone}
                  now={instant}
                  onChanged={onChanged}
                  works={works}
                  worksStatus={worksStatus}
                />
              )}
            </>
          )}
          {selfBookingEnabled &&
            active
              .filter((c) => c.canManageSchedule)
              .map((c) => (
                <AvailabilityPanel
                  key={c.id + first}
                  cabinetRole="student"
                  cardId={c.id}
                  zone={timezone}
                  from={from}
                  to={to}
                  onChanged={onChanged}
                />
              ))}
        </>
      )}
    </section>
  );
}
