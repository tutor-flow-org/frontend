import { useState } from "react";
import { studentAvailability } from "../../../scheduling/api/student-availability";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { nowIn, zonedDayStart, zonedParts } from "../../../../shared/dates/zoned";
import { addDays } from "../../../../shared/dates/dates";
import { Button } from "../../../../shared/cabinet/ui/button";
import { whenLabel } from "../../../scheduling/ui/teacher/lesson-panels";

export function StudentAvailability({
  cardId,
  timezone,
  onCreate,
}: {
  cardId: string;
  timezone: string;
  onCreate: (date: string, time: string) => void;
}) {
  const [date, setDate] = useState(() => nowIn(timezone).today);
  const from = zonedDayStart(date, timezone),
    to = zonedDayStart(addDays(date, 7), timezone);
  const hours = useSessionQuery(keys.cardHours(cardId, from, to), (signal) =>
    studentAvailability.hours(cardId, from, to, signal),
  );
  const matches = useSessionQuery(keys.cardMatches(cardId, from, to), (signal) =>
    studentAvailability.matches(cardId, from, to, signal),
  );
  const error = hours.error ?? matches.error;
  return (
    <section className="grid gap-3" aria-label="Доступное время ученика">
      <h3 className="font-bold">Удобное время ученика</h3>
      <label className="grid w-fit gap-1">
        Неделя с даты
        <input
          type="date"
          className="rounded-xl border bg-card p-2"
          value={date}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
        />
      </label>
      {error ? (
        <div role="alert">
          <p>{describeError(error)}</p>
          <Button
            onClick={() => {
              void hours.refetch();
              void matches.refetch();
            }}
          >
            Повторить загрузку времени
          </Button>
        </div>
      ) : (
        <>
          {!hours.data && <p role="status">Загружаем удобные часы…</p>}
          {hours.data?.length === 0 && (
            <p>Ученик или ответственный взрослый ещё не указал удобное время на эту неделю.</p>
          )}
          <ul className="grid gap-2">
            {hours.data?.map((item) => (
              <li key={`${item.starts_at}:${item.ends_at}`} className="rounded-xl border p-3">
                {whenLabel(item.starts_at, timezone)} — {whenLabel(item.ends_at, timezone)}
              </li>
            ))}
          </ul>
          <h4 className="font-bold">Совпадения с вашими публикациями</h4>
          {!matches.data && <p role="status">Ищем совпадения…</p>}
          {matches.data?.length === 0 && (
            <p>Подходящих слотов нет. Проверьте публикации доступных часов.</p>
          )}
          {matches.data?.map((slot) => (
            <div
              key={`${slot.publication_id}:${slot.starts_at}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
            >
              <span>
                {whenLabel(slot.starts_at, timezone)} · {slot.price.amount} ₽
              </span>
              <Button
                onClick={() => {
                  const value = zonedParts(slot.starts_at, timezone);
                  onCreate(value.date, value.time);
                }}
              >
                Создать занятие
              </Button>
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            Выбор времени открывает форму занятия. Занятость и пересечения проверяются сервером при
            сохранении.
          </p>
        </>
      )}
    </section>
  );
}
