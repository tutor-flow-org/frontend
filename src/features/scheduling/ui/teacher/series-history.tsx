import { useState } from "react";
import { seriesOperationsApi } from "../../api/series-operations";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { nowIn, zonedDayStart } from "../../../../shared/dates/zoned";
import { addDays, daysBetween } from "../../../../shared/dates/dates";
import { Button } from "../../../../shared/cabinet/ui/button";
import { whenLabel } from "./lesson-panels";

const labels: Record<string, string> = {
  created: "Серия создана",
  updated: "Изменены повторения",
  paused: "Приостановлена",
  resumed: "Возобновлена",
  deleted: "Серия прекращена",
  prepared: "Подготовлены занятия",
};
export function SeriesHistory({ seriesId, timezone }: { seriesId: string; timezone: string }) {
  const query = useSessionQuery(keys.seriesHistory(seriesId), (signal) =>
    seriesOperationsApi.history(seriesId, signal),
  );
  return (
    <section className="grid gap-2" aria-label="История серии">
      <h4 className="font-bold">История изменений</h4>
      {query.isPending && <p role="status">Загружаем историю…</p>}
      {query.isError && (
        <p role="alert">
          {describeError(query.error)}{" "}
          <Button onClick={() => void query.refetch()}>Повторить историю</Button>
        </p>
      )}
      {query.data?.length === 0 && <p>Изменений пока нет.</p>}
      <ol className="grid gap-2">
        {query.data?.map((row) => (
          <li key={row.id} className="rounded-xl border p-3">
            <b>{labels[row.kind] ?? "Изменение серии"}</b>
            <p>{whenLabel(row.happened_at, timezone)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PrepareSeries({
  seriesId,
  timezone,
  onDone,
}: {
  seriesId: string;
  timezone: string;
  onDone: () => void;
}) {
  const [from, setFrom] = useState(() => nowIn(timezone).today);
  const [until, setUntil] = useState(() => addDays(nowIn(timezone).today, 14));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const cache = useSessionCache();
  const save = async () => {
    if (busy) return;
    setError("");
    setMessage("");
    if (!from || !until || daysBetween(from, until) < 0 || daysBetween(from, until) >= 62) {
      setError("Выберите период от 1 до 62 дней.");
      return;
    }
    setBusy(true);
    try {
      const result = await seriesOperationsApi.prepare(
        seriesId,
        zonedDayStart(from, timezone),
        zonedDayStart(addDays(until, 1), timezone),
      );
      await cache.invalidate(keys.schedule, keys.learner);
      setMessage(`Период подготовлен. Конфликтов повторений: ${result.conflicts.length}.`);
      onDone();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="grid gap-2" aria-label="Подготовка повторений">
      <h4 className="font-bold">Подготовить занятия на период</h4>
      <p className="text-sm text-muted-foreground">
        Создаёт события по уже согласованному правилу серии. Правило повторения не меняется.
      </p>
      <label className="grid gap-1">
        С даты
        <input
          className="rounded-xl border bg-card p-2"
          type="date"
          value={from}
          disabled={busy}
          onChange={(event) => setFrom(event.target.value)}
        />
      </label>
      <label className="grid gap-1">
        По дату включительно
        <input
          className="rounded-xl border bg-card p-2"
          type="date"
          value={until}
          min={from}
          disabled={busy}
          onChange={(event) => setUntil(event.target.value)}
        />
      </label>
      <div>
        <Button disabled={busy} onClick={() => void save()}>
          Подготовить занятия
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
