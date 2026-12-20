import { Clock3 } from "lucide-react";
import type { MouseEvent } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { ScheduleData, ScheduleLesson } from "../../../shared/cabinet/model/types";
import { parseDate, weekDates, weekdayIndex } from "../../../shared/dates/dates";
import { upcomingFreeWindows } from "../model/free-slots";
import { isPast, lessonsOn } from "../model/lessons";
import { timeAtOffset, timeInWindow } from "../model/new-lesson";
import { toMinutes } from "../../../shared/cabinet/model/time";
import { assignColumns, blockPosition, gridHours, nowOffsetHours } from "../model/schedule-layout";
import { cx } from "../../../shared/cabinet/ui/cx";
import { FreeSlot } from "./free-slot";
import { LessonBlock } from "./lesson-block";
import styles from "./schedule.module.css";
import type { BusyPeriod } from "../model/calendar-busy";

const text = cabinet.teacher.schedule;

type Props = {
  data: ScheduleData;
  lessons: ScheduleLesson[];
  date: string;
  onOpen: (lesson: ScheduleLesson) => void;
  onCreate: (date: string, start: string) => void;
  busy?: BusyPeriod[];
};

export function WeekView({ data, lessons, date, onOpen, onCreate, busy = [] }: Props) {
  const { today, now, work } = data;
  const dates = weekDates(date);
  const hours = gridHours(work);
  const nowOffset = nowOffsetHours(now, work);
  const freeByDate =
    data.showFreeWindows === false
      ? []
      : upcomingFreeWindows(data.lessons, dates, work, today, now);

  const createAt = (day: string, event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const hourHeight = rect.height / hours.length;
    const offset = event.clientY - rect.top;
    const hourIndex = Math.floor(offset / hourHeight);
    const start = timeAtOffset(
      work.start,
      hourIndex,
      (offset - hourIndex * hourHeight) / hourHeight,
    );
    if (day === today && toMinutes(start) < toMinutes(now)) return;
    onCreate(day, start);
  };

  return (
    <div className={styles.scroller} role="group" aria-label={text.weekGridLabel}>
      <div
        className={styles.week}
        style={{ "--days": dates.length, "--hours": hours.length } as React.CSSProperties}
      >
        <div className={styles.corner}>
          <Clock3 size={18} aria-hidden="true" />
        </div>
        {dates.map((day) => (
          <div key={day} className={cx(styles.dayHead, day === today && styles.todayHead)}>
            <span>{cabinet.weekdays[weekdayIndex(day)]}</span>
            <b className={cx(styles.dayNumber, day === today && styles.todayNumber)}>
              {parseDate(day).getDate()}
            </b>
          </div>
        ))}

        <div className={styles.times} aria-hidden="true">
          {hours.map((hour, index) => (
            <span
              key={hour}
              className={styles.timeLabel}
              style={{ top: `calc(var(--schedule-hour-height) * ${index})` }}
            >
              {hour}
            </span>
          ))}
        </div>

        {dates.map((day) => (
          <div key={day} className={cx(styles.dayColumn, day === today && styles.todayColumn)}>
            {day >= today && (
              // Мышью — клик по пустому месту; с клавиатуры то же делают свободные окна и «+ Урок» в шапке.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
              <div className={styles.columnHit} onClick={(event) => createAt(day, event)} />
            )}
            {busy
              .filter((period) => period.date === day)
              .map((period) => {
                const position = blockPosition(period.start, period.gridDurationMin, work.start);
                return (
                  <div
                    key={period.id}
                    className={styles.busyPeriod}
                    role="note"
                    aria-label={`Личная занятость: ${day}, ${period.start}–${period.end}, ${period.durationMin} мин`}
                    title={`Личная занятость · ${period.start}–${period.end}`}
                    style={{
                      top: `calc(var(--schedule-hour-height) * ${position.topHours} + 1px)`,
                      height: `max(12px, calc(var(--schedule-hour-height) * ${position.heightHours} - 2px))`,
                    }}
                  >
                    {period.gridDurationMin >= 30 && (
                      <>
                        <b>Занято</b>
                        <span>
                          {period.start}–{period.end}
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            {freeByDate
              .filter((item) => item.date === day)
              .map(({ window }) => {
                const position = blockPosition(
                  window.start,
                  toMinutes(window.end) - toMinutes(window.start),
                  work.start,
                );
                return (
                  <FreeSlot
                    key={`${day}-${window.start}`}
                    onCreate={(fraction) =>
                      onCreate(day, timeInWindow(window.start, window.end, fraction))
                    }
                    label={text.freeLabel(
                      cabinet.weekdays[weekdayIndex(day)] ?? "",
                      window.start,
                      window.end,
                    )}
                    style={{
                      top: `calc(var(--schedule-hour-height) * ${position.topHours} + 2px)`,
                      height: `calc(var(--schedule-hour-height) * ${position.heightHours} - 4px)`,
                    }}
                  />
                );
              })}
            {assignColumns(lessonsOn(lessons, day)).map(({ lesson, column, columns }) => {
              const position = blockPosition(lesson.start, lesson.durationMin, work.start);
              return (
                <LessonBlock
                  key={lesson.id}
                  lesson={lesson}
                  past={isPast(lesson, today, now)}
                  onOpen={onOpen}
                  position={{
                    top: `calc(var(--schedule-hour-height) * ${position.topHours} + 3px)`,
                    height: `max(4px, calc(var(--schedule-hour-height) * ${position.heightHours} - 6px))`,
                    left: `calc(${(100 / columns) * column}% + 4px)`,
                    width: `calc(${100 / columns}% - 8px)`,
                  }}
                />
              );
            })}
            {day === today && nowOffset !== null && (
              <div
                className={styles.now}
                style={{ top: `calc(var(--schedule-hour-height) * ${nowOffset})` }}
                data-time={now}
                role="img"
                aria-label={`${text.now} ${now}`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
