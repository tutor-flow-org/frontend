import { useState, type ReactNode } from "react";
import { BellRing, BookOpen, CalendarDays, ChevronRight, Clock3, Users, Video } from "lucide-react";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { formatMinutes, toMinutes } from "@/shared/cabinet/model/time";
import { formatDayMonth, formatLongDay } from "@/shared/dates/dates";
import { useAccountIdentity } from "@/features/identity/auth/use-account";
import type { StudentWork } from "@/features/assignments/api/works";
import { materialHref } from "../materials/library";
import { workLink } from "@/features/learning/model/next-step";
import { LessonActions } from "./lesson-actions";
import { gridWindow, lessonWorks, workStatus, type Entry, type Day } from "./timetable";
import styles from "./timetable.module.css";

type Open = { open: (entry: Entry) => void };
type Calendar = { days: Day[]; today: string; pick: (date: string) => void };
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
function count(n: number) {
  const suffix =
    n % 100 >= 11 && n % 100 <= 14
      ? "ов"
      : n % 10 === 1
        ? ""
        : n % 10 >= 2 && n % 10 <= 4
          ? "а"
          : "ов";
  return n + " урок" + suffix;
}

export function DayStrip({ days, today, current, pick }: Calendar & { current?: string }) {
  return (
    <div className={styles.strip}>
      {days.map(({ date, entries }, i) => (
        <button
          key={date}
          type="button"
          onClick={() => pick(date)}
          aria-label={formatLongDay(date) + ", " + count(entries.length)}
          aria-current={date === today ? "date" : undefined}
          aria-pressed={date === current}
        >
          {weekdays[i]}
          <strong>{Number(date.slice(-2))}</strong>
          {current && (
            <span className={styles.marks}>
              {entries.slice(0, 4).map((e) => (
                <i key={e.key} data-tone={e.tone} />
              ))}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Reminder({ entries, open }: { entries: Entry[] } & Open) {
  return (
    <>
      {entries.map((e) => (
        <button type="button" className={styles.reminder} key={e.key} onClick={() => open(e)}>
          <BellRing size={19} aria-hidden />
          <span>
            <strong>Подтверди участие</strong>
            {e.subject}, {formatDayMonth(e.date)} в {e.start}
          </span>
          <ChevronRight size={17} aria-hidden />
        </button>
      ))}
    </>
  );
}

function LessonRow({ entry: e, selected, open }: { entry: Entry; selected?: boolean } & Open) {
  return (
    <button
      type="button"
      className={styles.row}
      data-tone={e.tone}
      aria-pressed={selected}
      onClick={() => open(e)}
    >
      <span>
        <strong>{e.start}</strong>
        {e.end}
      </span>
      <span>
        <strong>{e.subject}</strong>
        {e.teacher}
        <small>
          {e.lesson.group && <Users size={15} aria-label="Группа" />}
          {e.online && <Video size={15} aria-hidden />}
          {!e.active || e.reply ? e.status : e.format || e.lesson.duration_minutes + " мин"}
        </small>
      </span>
      <ChevronRight size={18} aria-hidden />
    </button>
  );
}

function Join({ entry }: { entry: Entry }) {
  return (
    entry.join && (
      <a className={styles.join} href={entry.join} target="_blank" rel="noopener noreferrer">
        <Video size={18} aria-hidden />
        Войти на урок
      </a>
    )
  );
}

type DetailProps = {
  zone: string;
  now: number;
  onChanged: () => Promise<void>;
  works: StudentWork[];
  worksStatus: ReactNode;
};

function LessonDetail({
  entry: e,
  zone,
  now,
  onChanged,
  works,
  worksStatus,
}: DetailProps & { entry: Entry }) {
  const account = useAccountIdentity();
  const { lesson, card } = e;
  const reason = lesson.participation_cancellation_reason || lesson.cancellation_reason;
  return (
    <article className={styles.detail} tabIndex={-1} id="student-lesson" aria-label="Занятие">
      <div className={styles.hero} data-tone={e.tone}>
        <span>
          <Clock3 size={14} aria-hidden />
          {e.status}
        </span>
        <h2>{e.subject}</h2>
        {e.teacher}
        <img alt="" src="/student-schedule/calendar.webp" width="360" height="360" />
      </div>
      <div className={styles.info}>
        <div className={styles.time}>
          <CalendarDays size={17} aria-hidden />
          <time dateTime={lesson.starts_at}>
            {formatDayMonth(e.date)}, {e.range}
          </time>
          <span>{lesson.duration_minutes} мин</span>
        </div>
        {lesson.group && <p>Групповое занятие</p>}
        {e.format && <p className={styles.mobileFormat}>{e.format}</p>}
        {e.topic && (
          <p>
            Тема урока<strong>{e.topic}</strong>
          </p>
        )}
        {reason && (
          <p>
            Причина отмены<strong>{reason}</strong>
          </p>
        )}
        {worksStatus ??
          lessonWorks(e, works).map((w) =>
            w.library_only ? (
              w.materials?.map((m) => (
                <CabinetLink
                  className={styles.work}
                  key={w.id + m.item_id}
                  href={materialHref(w.id, m.item_id)}
                >
                  <BookOpen size={19} aria-hidden />
                  <span>
                    <strong>{m.title}</strong>Материал к уроку
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </CabinetLink>
              ))
            ) : (
              <CabinetLink
                className={styles.work}
                key={w.id}
                href={
                  workLink(w, w.next_test?.item_id ?? w.latest_result?.item_id) +
                  "&from=schedule&lesson=" +
                  encodeURIComponent(lesson.id)
                }
              >
                <BookOpen size={19} aria-hidden />
                <span>
                  <strong>{w.title}</strong>
                  {workStatus(w, now)}
                </span>
                <ChevronRight size={18} aria-hidden />
              </CabinetLink>
            ),
          )}
        <Join entry={e} />
        {e.online && !e.join && (
          <p className={styles.note}>Вход откроется за 5 минут до начала урока</p>
        )}
        {!card.canManageSchedule && (
          <p className={styles.note}>
            Расписание доступно для просмотра. Изменения согласует ответственный за расписание.
          </p>
        )}
        <LessonActions
          cabinetRole="student"
          lesson={lesson}
          zone={zone}
          now={now}
          accountId={account.data?.id ?? null}
          canManageSchedule={card.canManageSchedule}
          onChanged={onChanged}
          studentPlan
        />
      </div>
    </article>
  );
}

export function DayPlan({
  day,
  today,
  selected,
  open,
  pending,
  next,
  emptyWeek,
  ...detail
}: DetailProps &
  Open & {
    day: Day;
    today: string;
    selected?: Entry;
    pending: Entry[];
    next?: Entry;
    emptyWeek: boolean;
  }) {
  return (
    <div className={styles.day}>
      <div className={styles.summary}>
        <h2>
          {day.date === today ? "Сегодня, " + formatDayMonth(today) : formatLongDay(day.date)}
        </h2>
        <span>{count(day.entries.length)}</span>
      </div>
      {selected && <LessonDetail key={selected.key} entry={selected} {...detail} />}
      <div className={styles.list}>
        {day.entries.map((entry) => (
          <LessonRow
            key={entry.key}
            entry={entry}
            selected={entry.key === selected?.key}
            open={open}
          />
        ))}
        {!selected && (
          <div className={styles.empty}>
            <CalendarDays size={28} aria-hidden />
            <strong>{emptyWeek ? "На этой неделе занятий нет." : "В этот день занятий нет"}</strong>
            {next && (
              <button className={styles.back} onClick={() => open(next)}>
                Следующий урок {formatDayMonth(next.date)} в {next.start}
              </button>
            )}
          </div>
        )}
        <Reminder entries={pending} open={open} />
      </div>
    </div>
  );
}

export function WeekPlan({ days, today, now, open, pick }: Calendar & Open & { now: string }) {
  const [past, setPast] = useState(false);
  const items = days.flatMap((d) => d.entries);
  const join = items.find((e) => e.join);
  const grid = gridWindow(days);
  const hidePast = items.some((e) => e.date >= today) && items.some((e) => e.date < today);
  const current = toMinutes(now);
  return (
    <>
      {join && (
        <div className={styles.upcoming}>
          <span>
            <strong>{join.subject}</strong>
            {join.range}, {join.teacher}
          </span>
          <Join entry={join} />
        </div>
      )}
      {grid && (
        <div className={styles.week}>
          <div className={styles.weekHead}>
            <Clock3 size={17} aria-hidden />
            <DayStrip days={days} today={today} pick={pick} />
          </div>
          <div
            className={styles.grid}
            style={{
              height: grid.hours * grid.rowHeight,
              backgroundSize: "100% " + grid.rowHeight + "px",
            }}
          >
            <div>
              {Array.from({ length: grid.hours }, (_, i) => (
                <span key={i} style={{ height: grid.rowHeight }}>
                  {formatMinutes((grid.start + i) * 60)}
                </span>
              ))}
            </div>
            {days.map((day) => (
              <div key={day.date} data-today={day.date === today}>
                {day.date === today &&
                  current >= grid.start * 60 &&
                  current < (grid.start + grid.hours) * 60 && (
                    <i
                      className={styles.line}
                      style={{ top: (current / 60 - grid.start) * grid.rowHeight }}
                    />
                  )}
                {day.entries.map((e) => (
                  <button
                    key={e.key}
                    data-tone={e.tone}
                    type="button"
                    style={{
                      top: (e.startMinute / 60 - grid.start) * grid.rowHeight,
                      height: ((e.endMinute - e.startMinute) * grid.rowHeight) / 60 - 2,
                    }}
                    aria-label={[
                      formatLongDay(e.date),
                      e.range,
                      e.subject,
                      e.teacher,
                      e.status,
                    ].join(", ")}
                    onClick={() => open(e)}
                  >
                    {e.start}
                    {!e.active && " — " + e.status}
                    <strong>{e.subject}</strong>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className={grid ? styles.agenda : styles.list}>
        {hidePast && (
          <button className={styles.back} aria-expanded={past} onClick={() => setPast(!past)}>
            {past ? "Скрыть прошедшие дни" : "Показать прошедшие дни"}
          </button>
        )}
        {days
          .filter((d) => d.entries.length && (!hidePast || past || d.date >= today))
          .map((d) => (
            <div className={styles.list} key={d.date}>
              <h2>{formatLongDay(d.date)}</h2>
              {d.entries.map((e) => (
                <LessonRow key={e.key} entry={e} open={open} />
              ))}
            </div>
          ))}
      </div>
    </>
  );
}
