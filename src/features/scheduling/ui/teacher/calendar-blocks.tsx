import { CalendarClock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/ui/kit/dialog";
import styles from "./lesson-sheet.module.css";
import { timezoneLabel } from "../../../../shared/dates/instant";
import { useRef, useState, type FormEvent } from "react";
import { calendarBlocksApi, type CalendarBlock } from "../../api/calendar-blocks";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { zonedParts } from "../../../../shared/dates/zoned";

export function PersonalBlocksDialog({ timezone }: { timezone: string }) {
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button icon={CalendarClock} className="my-5 rounded-full">
          Личные блоки
        </Button>
      </DialogTrigger>
      <DialogContent
        className={styles.dialog}
        overlayClassName={styles.overlay}
        showCloseButton={!pending}
      >
        <DialogHeader className={styles.dialogHeading}>
          <DialogTitle>Личные блоки</DialogTitle>
          <DialogDescription>Это время будет отмечено в вашем календаре.</DialogDescription>
        </DialogHeader>
        <div className={styles.dialogBody}>
          <CalendarBlocks timezone={timezone} onPending={setPending} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CalendarBlocks({
  timezone,
  onPending,
}: {
  timezone: string;
  onPending?: (pending: boolean) => void;
}) {
  const cache = useSessionCache();
  const query = useSessionQuery(keys.calendarBlocks, calendarBlocksApi.list);
  const blocks = query.data ?? null;
  const [editing, setEditing] = useState<CalendarBlock | null>(null);
  const [busy, setPending] = useState(false);
  const pending = busy || query.isPending;
  const [commandError, setError] = useState("");
  const [status, setStatus] = useState("");
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const error = commandError || (query.error ? describeError(query.error) : "");
  const load = () => cache.invalidate(keys.schedule, keys.learner);
  async function run(action: () => Promise<void>) {
    setPending(true);
    onPending?.(true);
    setError("");
    setStatus("");
    try {
      await action();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setPending(false);
      onPending?.(false);
    }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const local = String(data.get("start"));
    const duration = Number(data.get("duration"));
    void run(async () => {
      if (editing) await calendarBlocksApi.update(editing.id, local, duration);
      else {
        const key = JSON.stringify([local, duration]);
        if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
        await calendarBlocksApi.create(local, duration, attempt.current.id);
      }
      setEditing(null);
      attempt.current = null;
      form.reset();
      await load();
      setStatus(editing ? "Личный блок сохранён." : "Личный блок добавлен.");
    });
  }
  const start = editing ? zonedParts(editing.starts_at, timezone) : null;
  const field = "grid gap-1 text-sm font-bold";
  const input = "rounded-xl border bg-card px-3 py-2 text-sm";
  return (
    <section
      className={onPending ? styles.blocks : "m-4 grid gap-4 rounded-3xl border bg-card p-5"}
      aria-label="Личные блоки календаря"
    >
      {!onPending && <h2 className="text-xl font-black">Личные блоки календаря</h2>}
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {blocks === null && !pending && (
        <Button onClick={() => void run(load)}>Загрузить блоки</Button>
      )}
      {pending && blocks === null && <p role="status">Загружаем блоки…</p>}
      {blocks && blocks.length > 0 && (
        <ul aria-label="Созданные блоки" className="grid gap-2">
          {blocks.map((block) => (
            <li
              key={block.id}
              className="flex flex-wrap items-center gap-3 rounded-xl bg-secondary p-3"
            >
              <time dateTime={block.starts_at}>
                {new Intl.DateTimeFormat("ru", {
                  dateStyle: "short",
                  timeStyle: "short",
                  timeZone: block.timezone,
                }).format(new Date(block.starts_at))}
              </time>
              <span>
                {timezoneLabel(block.timezone)} · {block.duration_minutes} мин
              </span>
              <Button size="sm" disabled={pending} onClick={() => setEditing(block)}>
                Изменить блок
              </Button>
              <Button
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (window.confirm("Удалить личный блок?"))
                    void run(async () => {
                      await calendarBlocksApi.remove(block.id);
                      setEditing(null);
                      await load();
                      setStatus("Личный блок удалён.");
                    });
                }}
              >
                Удалить блок
              </Button>
            </li>
          ))}
        </ul>
      )}
      {blocks?.length === 0 && (
        <p className="text-sm text-muted-foreground">Личных блоков пока нет.</p>
      )}
      <form key={editing?.id ?? "new"} className="flex flex-wrap items-end gap-3" onSubmit={save}>
        <label className={field}>
          Дата и время
          <input
            name="start"
            type="datetime-local"
            className={input}
            required
            defaultValue={start ? `${start.date}T${start.time}` : undefined}
          />
        </label>
        <label className={field}>
          Длительность в минутах
          <input
            name="duration"
            type="number"
            min={5}
            max={480}
            className={input}
            required
            defaultValue={editing?.duration_minutes ?? 60}
          />
        </label>
        <Button type="submit" variant="primary" disabled={pending}>
          {editing ? "Сохранить блок" : "Добавить личный блок"}
        </Button>
        {editing && (
          <Button type="button" onClick={() => setEditing(null)}>
            Отменить изменение
          </Button>
        )}
      </form>
      <p className="text-xs text-muted-foreground">
        Часовой пояс профиля — {timezoneLabel(timezone)}.
      </p>
    </section>
  );
}
