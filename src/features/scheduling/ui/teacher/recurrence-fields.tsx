import { weekdayIndex } from "@/shared/dates/dates";
import styles from "@/styles/new-lesson-sheet.module.css";
import { useId } from "react";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import type { RecurrenceDraft } from "../../model/recurrence-draft";
import { MIN_LIVE_DURATION, MAX_LIVE_DURATION } from "../../model/live-lesson";
import { Input } from "@/shared/ui/kit/input";
import { CabinetDetails } from "../../../../shared/cabinet/cabinet-details";

export function RecurrenceFields({
  value,
  date,
  start,
  duration,
  onChange,
}: {
  value: RecurrenceDraft;
  date: string;
  start: string;
  duration: number;
  onChange: (value: RecurrenceDraft) => void;
}) {
  const id = useId();
  const defaultDay = date ? weekdayIndex(date) : null;
  const field = "grid gap-1 text-sm font-bold";
  const input = "w-full rounded-xl border bg-card p-2 text-sm";
  return (
    <>
      {value.frequency === "weekly" && (
        <fieldset className={styles.weekly}>
          <legend>Дни недели</legend>
          <div className={styles.days}>
            {cabinet.weekdays.map((name, weekday) => {
              const active = value.slots.length
                ? value.slots.some((item) => item.weekday === weekday)
                : weekday === defaultDay;
              return (
                <button
                  type="button"
                  key={weekday}
                  disabled={active && !value.slots.length}
                  aria-pressed={active}
                  onClick={() => {
                    const days = value.slots.length
                      ? value.slots
                      : defaultDay === null
                        ? []
                        : [{ weekday: defaultDay, starts_at: start, duration_minutes: duration }];
                    onChange({
                      ...value,
                      slots: active
                        ? days.filter((item) => item.weekday !== weekday)
                        : [...days, { weekday, starts_at: start, duration_minutes: duration }],
                    });
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
          {value.slots.length === 0 ? (
            <small>Повторяем в день и время первого урока.</small>
          ) : (
            cabinet.weekdays.map((name, weekday) => {
              const slot = value.slots.find((item) => item.weekday === weekday);
              if (!slot) return null;
              const update = (patch: Partial<typeof slot>) =>
                onChange({
                  ...value,
                  slots: value.slots.map((item) =>
                    item.weekday === weekday ? { ...item, ...patch } : item,
                  ),
                });
              return (
                <div key={weekday} className="grid grid-cols-2 gap-3">
                  <label className={field}>
                    Время · {name}
                    <Input
                      type="time"
                      required
                      value={slot.starts_at}
                      onChange={(event) => update({ starts_at: event.target.value })}
                    />
                  </label>
                  <label className={field}>
                    Минуты · {name}
                    <Input
                      type="number"
                      min={MIN_LIVE_DURATION}
                      max={MAX_LIVE_DURATION}
                      required
                      value={slot.duration_minutes || ""}
                      onChange={(event) => update({ duration_minutes: Number(event.target.value) })}
                    />
                  </label>
                </div>
              );
            })
          )}
        </fieldset>
      )}
      <CabinetDetails title="Подробнее: правило повторения">
        <label className={field}>
          Период повторения
          <select
            className={input}
            value={value.frequency}
            onChange={(event) =>
              onChange({ ...value, frequency: event.target.value as RecurrenceDraft["frequency"] })
            }
          >
            <option value="daily">Каждый день</option>
            <option value="weekly">По неделям</option>
            <option value="monthly">По месяцам</option>
          </select>
        </label>
        <label className={field} htmlFor={`${id}-interval`}>
          Интервал повторения
          <Input
            id={`${id}-interval`}
            type="number"
            min={1}
            required
            value={value.interval || ""}
            onChange={(event) => onChange({ ...value, interval: Number(event.target.value) })}
          />
          <span className="text-xs font-normal text-muted-foreground">
            В днях, неделях или месяцах согласно выбранному периоду.
          </span>
        </label>
        <label className={field}>
          Окончание серии
          <select
            className={input}
            value={value.end}
            onChange={(event) =>
              onChange({ ...value, end: event.target.value as RecurrenceDraft["end"] })
            }
          >
            <option value="count">После заданного числа занятий</option>
            <option value="until">До даты включительно</option>
            <option value="never">Без даты окончания</option>
          </select>
        </label>
        {value.end === "until" && (
          <label className={field} htmlFor={`${id}-until`}>
            Последняя дата серии
            <Input
              id={`${id}-until`}
              type="date"
              min={date}
              required
              value={value.until}
              onChange={(event) => onChange({ ...value, until: event.target.value })}
            />
          </label>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={value.skipNonexistent}
            onChange={(event) => onChange({ ...value, skipNonexistent: event.target.checked })}
          />
          Пропускать время, которого нет при переводе часов
        </label>
        <p className="m-0 text-xs text-muted-foreground">
          Для длинной или бессрочной серии сначала отображаются ближайшие занятия. Пересечения и
          исключения проверяются при сохранении.
        </p>
      </CabinetDetails>
    </>
  );
}
