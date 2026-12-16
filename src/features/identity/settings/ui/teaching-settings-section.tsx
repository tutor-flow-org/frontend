import { useState, type FormEvent } from "react";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { rubPrice } from "../../../../shared/money/rubles";
import { teachingSettingsApi } from "../api/teaching-settings";
import { Button } from "../../../../shared/cabinet/ui/button";

export function TeachingSettingsSection() {
  const cache = useSessionCache();
  const settingsQuery = useSessionQuery(keys.teachingSettings, teachingSettingsApi.get);
  const settings = settingsQuery.data;
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState("");
  const [status, setStatus] = useState("");
  const error = commandError || (settingsQuery.isError ? describeError(settingsQuery.error) : "");
  const load = () => settingsQuery.refetch();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || busy) return;
    const fields = new FormData(event.currentTarget);
    const raw = String(fields.get("price")).trim();
    const price = raw ? rubPrice(raw) : null;
    const duration = Number(fields.get("duration"));
    if ((raw && !price) || !Number.isInteger(duration) || duration < 5 || duration > 480) {
      setError("Введите корректную цену и длительность от 5 до 480 минут.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const next = await teachingSettingsApi.update({
        ...(price?.amount !== settings.default_price?.amount ? { default_price: price } : {}),
        ...(duration !== settings.duration_minutes ? { duration_minutes: duration } : {}),
      });
      await cache.set(keys.teachingSettings, next);
      setStatus("Настройки занятий сохранены.");
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Настройки занятий" className="grid gap-4 rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-bold">Настройки занятий</h2>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!settings ? (
        <Button disabled={busy || settingsQuery.isFetching} onClick={() => void load()}>
          {settingsQuery.isFetching ? "Загрузка…" : "Загрузить настройки занятий"}
        </Button>
      ) : (
        <form
          key={JSON.stringify(settings)}
          className="grid gap-3"
          onSubmit={(event) => void save(event)}
        >
          <label className="grid gap-1 text-sm font-bold">
            Стоимость по умолчанию, ₽
            <input
              name="price"
              inputMode="decimal"
              className="rounded-xl border bg-card p-2"
              defaultValue={settings.default_price?.amount ?? ""}
            />
            <span className="font-normal text-muted-foreground">
              Пустое поле — без цены по умолчанию. 0 — бесплатное занятие.
            </span>
          </label>
          <label className="grid gap-1 text-sm font-bold">
            Длительность по умолчанию, мин
            <input
              name="duration"
              type="number"
              min={5}
              max={480}
              step={1}
              required
              className="rounded-xl border bg-card p-2"
              defaultValue={settings.duration_minutes}
            />
          </label>
          <Button type="submit" disabled={busy} variant="primary">
            Сохранить настройки занятий
          </Button>
        </form>
      )}
    </section>
  );
}
