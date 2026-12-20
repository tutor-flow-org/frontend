import { Check } from "lucide-react";
import { initialsOf } from "../../students/model/new-student";
import { cents, rub } from "../model/income";
import styles from "./ledger.module.css";
import { FormError } from "@/shared/cabinet/ui/form-error";
import { useId, useRef, useState } from "react";
import { ApiError, describeError } from "../../../shared/api/client";
import { keys } from "../../../shared/api/query-keys";
import { useSessionCache } from "../../../shared/api/query";
import { formatInstant } from "../../../shared/dates/instant";
import { nowIn } from "../../../shared/dates/zoned";
import { Button } from "../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../shared/cabinet/ui/notifications";
import { Input } from "../../../shared/ui/kit/input";
import { rubPrice } from "../../../shared/money/rubles";
import { lessonPayments, type LessonPayment, type LessonReceivable } from "../api/lesson-payments";

const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
const receiptDate = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "UTC" });
export const formatRubles = (amount: string) => rubles.format(Number(amount));

type Entry =
  { balance: LessonReceivable; payment?: never } | { payment: LessonPayment; balance?: never };
type Action = { kind: "edit"; id: string; revision?: number } | { kind: "remove" };

export function PaymentEntry({
  entry,
  timezone,
  compact = false,
  onRecorded,
}: {
  entry: Entry;
  timezone: string;
  compact?: boolean;
  onRecorded?: (payment: LessonPayment | null) => void;
}) {
  const { payment, balance } = entry;
  const row = payment ?? balance;
  const cache = useSessionCache();
  const { notify } = useNotifier();
  const amountId = useId();
  const dateId = useId();
  const locked = useRef(false);
  const [action, setAction] = useState<Action | null>(null);
  const [input, setInput] = useState("");
  const [receivedOn, setReceivedOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const value = rubPrice(input);
  const today = nowIn(timezone).today;
  const dateRequired = !payment || payment.received_on !== null;
  const validDate = receivedOn ? receivedOn <= today : !dateRequired;
  const validAmount = value && value.amount !== "0.00";
  const over = balance && value && cents(value.amount) > cents(balance.balance);
  const valid = validAmount && validDate && !over;
  const quickId = useRef<string | null>(null);
  const path = (id: string) => ({ lesson_id: row.lesson_id, card_id: row.card_id, payment_id: id });

  const edit = () => {
    setError("");
    setInput(payment?.received.amount ?? balance?.balance ?? "");
    setReceivedOn(payment ? (payment.received_on ?? "") : nowIn(timezone).today);
    setAction({
      kind: "edit",
      id: payment?.id ?? crypto.randomUUID(),
      revision: payment?.revision,
    });
  };
  const cancel = () => {
    setAction(null);
    setError("");
    setConflict(false);
  };
  const run = async (operation: () => Promise<LessonPayment | void>, message: string) => {
    if (locked.current || conflict) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const recorded = await operation();
      await cache.invalidate(keys.payments);
      setAction(null);
      if (onRecorded) onRecorded(balance && recorded ? recorded : null);
      if (!balance || !onRecorded) notify(message);
    } catch (reason) {
      const stale = reason instanceof ApiError && reason.code === "lesson_payment_conflict";
      setConflict(stale);
      setError(
        stale
          ? "Запись уже изменилась. Обновите список перед следующим изменением."
          : describeError(reason),
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  const quick = () => {
    if (!balance) return;
    const id = (quickId.current ??= crypto.randomUUID());
    void run(
      () =>
        lessonPayments.save(path(id), {
          amount: balance.balance,
          expected_balance: balance.balance,
          received_on: today,
        }),
      "Оплата записана.",
    );
  };
  if (!compact && !action)
    return (
      <li className={styles.row}>
        <button type="button" className={styles.person} onClick={edit} disabled={busy}>
          <span aria-hidden="true">{initialsOf(row.participant_name)}</span>
          <span>
            <b>{row.participant_name}</b>
            <small>{row.lesson_title || "Занятие"}</small>
          </span>
        </button>
        <div>
          <b>
            {payment
              ? payment.received_on
                ? receiptDate.format(new Date(payment.received_on))
                : "Дата не указана"
              : formatInstant(row.starts_at, timezone)}
          </b>
          <small>
            {payment ? "Урок · " + formatInstant(row.starts_at, timezone) : "Дата урока"}
          </small>
        </div>
        <div>
          <strong>{rub(cents(payment?.received.amount ?? balance?.balance ?? "0"))}</strong>
          <small>
            {payment
              ? "Получено"
              : Number(balance?.received) > 0
                ? "Из " + rub(cents(balance?.charged ?? "0"))
                : "К оплате"}
          </small>
        </div>
        <div className={styles.actions}>
          {payment ? (
            <>
              <Button size="sm" onClick={edit}>
                Изменить оплату
              </Button>
              <Button size="sm" onClick={() => setAction({ kind: "remove" })}>
                Удалить
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" icon={Check} disabled={conflict} loading={busy} onClick={quick}>
                Оплачено
              </Button>
              <button type="button" disabled={busy || conflict} onClick={edit}>
                Другая сумма или дата
              </button>
            </>
          )}
        </div>
        {error && (
          <div className="col-span-full">
            <FormError>{error}</FormError>
            {conflict && (
              <Button
                onClick={async () => {
                  await cache.invalidate(keys.payments);
                  quickId.current = null;
                  cancel();
                }}
              >
                Обновить список
              </Button>
            )}
          </div>
        )}
      </li>
    );
  return (
    <li className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-card p-3 [overflow-wrap:anywhere] sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          <b className="[overflow-wrap:anywhere]">{row.participant_name}</b>
          {!compact && (
            <span className="[overflow-wrap:anywhere] text-sm text-muted-foreground">
              {row.lesson_title || "Занятие"} · {formatInstant(row.starts_at, timezone)}
            </span>
          )}
          {payment && (
            <span className="text-sm text-muted-foreground">
              {payment.received_on
                ? `Поступление ${receiptDate.format(new Date(payment.received_on))}`
                : "Дата поступления не указана"}
            </span>
          )}
        </div>
        {payment && <b>{formatRubles(payment.received.amount)}</b>}
      </div>
      {balance && (
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums">
          <div>
            <dt className="text-muted-foreground">Начислено</dt>
            <dd className="m-0">{formatRubles(balance.charged)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Получено</dt>
            <dd className="m-0">{formatRubles(balance.received)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Остаток</dt>
            <dd className="m-0 font-bold">{formatRubles(balance.balance)}</dd>
          </div>
        </dl>
      )}
      {action?.kind === "edit" ? (
        <form
          className="grid gap-2"
          aria-label="Запись оплаты"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid)
              void run(
                () =>
                  lessonPayments.save(path(action.id), {
                    amount: value.amount,
                    received_on: receivedOn || null,
                    expected_revision: action.revision,
                    expected_balance: balance?.balance,
                  }),
                payment ? "Оплата изменена." : "Оплата записана.",
              );
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm font-bold" htmlFor={amountId}>
              Получено, ₽
              <Input
                id={amountId}
                className="min-h-11 border-muted-foreground"
                aria-invalid={!validAmount || !!over}
                aria-describedby={!validAmount || over ? amountId + "-error" : undefined}
                value={input}
                inputMode="decimal"
                maxLength={13}
                disabled={busy}
                onChange={(event) => setInput(event.target.value)}
              />
              {over && (
                <span className="text-destructive" id={amountId + "-error"}>
                  Сумма превышает остаток.
                </span>
              )}
              {!validAmount && (
                <span className="text-destructive" id={amountId + "-error"}>
                  Введите сумму больше нуля с точностью до копеек.
                </span>
              )}
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-bold" htmlFor={dateId}>
              Дата поступления
              <Input
                id={dateId}
                className="min-h-11 border-muted-foreground"
                aria-invalid={!validDate}
                aria-describedby={!validDate ? dateId + "-error" : undefined}
                type="date"
                value={receivedOn}
                max={today}
                required={dateRequired}
                disabled={busy}
                onChange={(event) => setReceivedOn(event.target.value)}
              />
              {!validDate && (
                <span className="text-destructive" id={dateId + "-error"}>
                  Выберите сегодняшнюю или более раннюю дату.
                </span>
              )}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" loading={busy} disabled={!valid || conflict}>
              Сохранить оплату
            </Button>
            <Button type="button" disabled={busy} onClick={cancel}>
              Отмена
            </Button>
          </div>
        </form>
      ) : action?.kind === "remove" && payment ? (
        <div className="grid gap-2">
          <p>
            Удалить запись об оплате на {formatRubles(payment.received.amount)}? Остаток к оплате
            будет пересчитан.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              loading={busy}
              disabled={conflict}
              onClick={() =>
                void run(
                  () => lessonPayments.remove(path(payment.id), payment.revision),
                  "Запись удалена. Остаток пересчитан.",
                )
              }
            >
              Да, удалить
            </Button>
            <Button type="button" disabled={busy} onClick={cancel}>
              Отмена
            </Button>
          </div>
        </div>
      ) : (
        (payment || (balance && Number(balance.balance) > 0)) && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={edit}
              variant={payment ? "default" : "primary"}
            >
              {payment ? "Изменить оплату" : "Записать оплату"}
            </Button>
            {payment && (
              <Button type="button" size="sm" onClick={() => setAction({ kind: "remove" })}>
                Удалить оплату
              </Button>
            )}
          </div>
        )
      )}
      {error && <FormError>{error}</FormError>}
      {conflict && (
        <div>
          <Button
            type="button"
            onClick={async () => {
              await cache.invalidate(keys.payments);
              cancel();
            }}
          >
            Обновить список
          </Button>
        </div>
      )}
    </li>
  );
}
