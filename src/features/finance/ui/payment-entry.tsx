import { useId, useState } from "react";
import { describeError } from "../../../shared/api/client";
import { keys } from "../../../shared/api/query-keys";
import { useSessionCache } from "../../../shared/api/query";
import { Button } from "../../../shared/cabinet/ui/button";
import { Input } from "../../../shared/ui/kit/input";
import { rubPrice } from "../../groups/api/groups";
import { lessonPayments, type LessonPayment } from "../api/lesson-payments";

const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });

export function PaymentEntry({
  lessonId,
  cardId,
  name,
  amount,
  lessonLabel,
}: {
  lessonId: string;
  cardId: string;
  name: string;
  amount?: string;
  lessonLabel?: string;
}) {
  const cache = useSessionCache();
  const amountId = useId();
  const [action, setAction] = useState<"edit" | "remove" | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const value = rubPrice(input);
  const valid = value && value.amount !== "0.00";
  const run = async (operation: () => Promise<LessonPayment | void>) => {
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      const payment = await operation();
      await cache.set<LessonPayment[]>(keys.lessonPayments(lessonId), (rows) => {
        if (!rows) return rows;
        const remaining = rows.filter((row) => row.card_id !== cardId);
        return payment ? [...remaining, payment] : remaining;
      });
      setAction(null);
      await cache.invalidate(keys.payments);
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="grid gap-2 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          <b className="break-words">{name}</b>
          {lessonLabel && <span className="text-sm text-muted-foreground">{lessonLabel}</span>}
        </div>
        <span>{amount === undefined ? "Оплата не записана" : rubles.format(Number(amount))}</span>
      </div>
      {action === "edit" ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) void run(() => lessonPayments.save(lessonId, cardId, value.amount));
          }}
        >
          <label className="grid gap-1 text-sm font-bold" htmlFor={amountId}>
            Получено, ₽
            <Input
              id={amountId}
              value={input}
              inputMode="decimal"
              maxLength={13}
              disabled={busy}
              onChange={(event) => setInput(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={!valid || busy}>
              Сохранить оплату
            </Button>
            <Button type="button" disabled={busy} onClick={() => setAction(null)}>
              Отмена
            </Button>
          </div>
        </form>
      ) : action === "remove" ? (
        <div className="grid gap-2">
          <p>Удалить запись об оплате?</p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() => void run(() => lessonPayments.remove(lessonId, cardId))}
            >
              Да, удалить
            </Button>
            <Button disabled={busy} onClick={() => setAction(null)}>
              Отмена
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setInput(amount ?? "");
              setAction("edit");
            }}
          >
            {amount === undefined ? "Записать оплату" : "Исправить оплату"}
          </Button>
          {amount !== undefined && (
            <Button size="sm" disabled={busy} onClick={() => setAction("remove")}>
              Удалить запись
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}
