import { timezoneLabel } from "../../../../shared/dates/instant";
import { useState } from "react";
import type { LiveLesson } from "../../api/lessons";
import { teacherAvailability } from "../../api/teacher-availability";
import { useSessionCache } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { zonedToUtc } from "../../../../shared/dates/zoned";
import { Button } from "../../../../shared/cabinet/ui/button";

export function LessonTimeOptions({
  lesson,
  timezone,
  onConflict,
}: {
  lesson: LiveLesson;
  timezone: string;
  onConflict: () => void;
}) {
  const [values, setValues] = useState(["", ""]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const cache = useSessionCache();
  const save = async () => {
    if (busy) return;
    setError("");
    setMessage("");
    try {
      const starts = [
        ...new Set(
          values.filter(Boolean).map((value) => {
            const [date, time] = value.split("T");
            if (!date || !time) throw new Error("Укажите дату и время.");
            return zonedToUtc(date, time, timezone);
          }),
        ),
      ];
      if (starts.length < 2) throw new Error("Укажите минимум два разных варианта времени.");
      if (starts.some((start) => Date.parse(start) <= Date.now()))
        throw new Error("Варианты времени должны быть в будущем.");
      setBusy(true);
      await teacherAvailability.timeOptions(lesson.id, lesson.version, starts);
      await cache.invalidate(keys.schedule, keys.learner);
      setMessage(
        "Варианты опубликованы. Ответственный участник сможет выбрать время в своём кабинете.",
      );
      setValues(["", ""]);
    } catch (caught) {
      setError(describeError(caught));
      onConflict();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="grid gap-3" aria-label="Варианты переноса">
      <h4 className="font-bold">Предложить варианты переноса</h4>
      <p className="text-sm text-muted-foreground">
        Участник выберет один вариант. До выбора время не резервируется. Часовой пояс:{" "}
        {timezoneLabel(timezone)}.
      </p>
      {values.map((value, index) => (
        <label key={index} className="grid gap-1 text-sm font-bold">
          Вариант {index + 1}
          <input
            type="datetime-local"
            className="rounded-xl border bg-card p-2"
            value={value}
            disabled={busy}
            onChange={(event) =>
              setValues((old) => old.map((item, i) => (i === index ? event.target.value : item)))
            }
          />
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || values.length >= 5} onClick={() => setValues([...values, ""])}>
          Добавить вариант
        </Button>
        <Button disabled={busy} onClick={() => void save()}>
          Предложить время
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
