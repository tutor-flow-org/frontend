import "@fontsource/nunito/900.css";
import { CalendarDays, Check, Clock3, Undo2 } from "lucide-react";
import { useState } from "react";
import { teacherRoutes } from "../../config/routes";
import { useSession } from "../../shared/cabinet/session/session-context";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { Button } from "../../shared/cabinet/ui/button";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { addDays, addMonths } from "../../shared/dates/dates";
import { zonedDayStart, zonedParts } from "../../shared/dates/zoned";
import { useZonedNow } from "../../shared/dates/use-zoned-now";
import { formatInstant } from "../../shared/dates/instant";
import {
  lessonPayments,
  receivables,
  type LessonPayment,
} from "../../features/finance/api/lesson-payments";
import { PaymentEntry } from "../../features/finance/ui/payment-entry";
import { IncomeReport } from "../../features/finance/ui/income-report";
import { cents, rub } from "../../features/finance/model/income";
import { lessonsApi, type LiveLesson } from "../../features/scheduling/api/lessons";
import { LessonSheet } from "../../features/scheduling/ui/teacher/lesson-sheet";
import styles from "../../features/finance/ui/ledger.module.css";

export function FinancePage() {
  const { timezone } = useSession();
  const { today } = useZonedNow(timezone);
  const current = today.slice(0, 7);
  const [selection, pick] = useState("");
  const month = selection || current;
  const [historyTab, setHistory] = useState(false);
  const [opened, open] = useState<LiveLesson | null>(null);
  const [saved, setSaved] = useState<LessonPayment | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [failure, setFailure] = useState("");
  const cache = useSessionCache();
  const from = zonedDayStart(addDays(today, -6), timezone);
  const to = zonedDayStart(addDays(today, 1), timezone);
  const completion = useSessionQuery(keys.needsCompletion(from, to), (signal) =>
    lessonsApi.needsCompletion(from, to, signal),
  );
  const last = completion.data?.reduce<LiveLesson | undefined>(
    (latest, item) => (!latest || item.endsAt > latest.endsAt ? item : latest),
    undefined,
  );
  const months = useSessionQuery(keys.paymentMonths, lessonPayments.months);
  const balances = useSessionQuery(keys.receivables, receivables);
  const start = month + "-01",
    end = addMonths(start, 1);
  const history = useSessionQuery(keys.monthPayments(start, end), (signal) =>
    lessonPayments.history(start, end, signal),
  );
  const tomorrow = addDays(today, 1);
  const daily = useSessionQuery(keys.monthPayments(today, tomorrow), (signal) =>
    lessonPayments.history(today, tomorrow, signal),
  );
  const amountToday = daily.data?.reduce(
    (sum, p) => sum + (p.received_on === today ? cents(p.received.amount) : 0),
    0,
  );
  const due = balances.data?.reduce((sum, row) => sum + cents(row.balance), 0);
  const pending = balances.data?.reduce(
    (sum, row) =>
      sum + (zonedParts(row.starts_at, timezone).date.startsWith(current) ? cents(row.balance) : 0),
    0,
  );
  const payments = history.data
    ?.slice()
    .sort(
      (a, b) =>
        (b.received_on ?? b.starts_at.slice(0, 10)).localeCompare(
          a.received_on ?? a.starts_at.slice(0, 10),
        ) || b.starts_at.localeCompare(a.starts_at),
    );
  const queries = [months, balances, history, daily, completion];
  const failed = queries.filter((q) => q.isError);
  const undo = async (payment: LessonPayment) => {
    if (undoing) return;
    setUndoing(true);
    setFailure("");
    try {
      await lessonPayments.remove(
        { lesson_id: payment.lesson_id, card_id: payment.card_id, payment_id: payment.id },
        payment.revision,
      );
      await cache.invalidate(keys.payments);
      setSaved((previous) => (previous?.id === payment.id ? null : previous));
    } catch (reason) {
      setFailure(describeError(reason));
      await cache.invalidate(keys.payments);
    } finally {
      setUndoing(false);
    }
  };
  const mark = (payment: LessonPayment | null) => {
    setSaved(payment);
    setFailure("");
  };
  return (
    <section className={styles.page}>
      <div className={styles.line}>
        <h1>Финансы</h1>
        <CabinetLink className={styles.schedule} href={teacherRoutes.schedule}>
          <CalendarDays size={17} />К расписанию
        </CabinetLink>
      </div>
      {failed.length > 0 && (
        <StatusPanel
          tone="error"
          title="Не все данные удалось загрузить"
          text={describeError(failed[0]?.error)}
          action={
            <Button onClick={() => failed.forEach((q) => void q.refetch())}>Повторить</Button>
          }
        />
      )}
      {months.data ? (
        <IncomeReport
          months={months.data}
          current={current}
          selected={month}
          onPick={pick}
          today={amountToday}
          outstanding={due}
          pending={pending}
          payments={payments}
        />
      ) : months.isPending ? (
        <StatusPanel tone="loading" title="Загружаем доходы…" />
      ) : null}
      {last && (
        <section className={styles.ribbon}>
          <div>
            <small>
              <Clock3 size={15} /> Урок закончился · {formatInstant(last.startsAt, timezone)}
            </small>
            <b>
              {last.group?.name || last.participants?.map((p) => p.name).join(", ")} ·{" "}
              {last.title || "Занятие"}
            </b>
          </div>
          <Button variant="primary" onClick={() => open(last)}>
            Подвести итог
          </Button>
        </section>
      )}
      <div className={styles.line}>
        <div className={styles.switch} role="group" aria-label="Список платежей">
          <button type="button" aria-pressed={!historyTab} onClick={() => setHistory(false)}>
            Ждут оплаты {balances.data?.length}
          </button>
          <button type="button" aria-pressed={historyTab} onClick={() => setHistory(true)}>
            История оплат
          </button>
        </div>
        {historyTab ? (
          <input
            className="min-w-0 max-w-full rounded-xl border bg-card p-2 text-sm"
            aria-label="Месяц оплаты"
            type="month"
            value={month}
            max={current}
            min="0001-01"
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value && event.currentTarget.validity.valid) pick(value);
            }}
          />
        ) : (
          <small>За всё время</small>
        )}
      </div>
      {saved && (
        <div className={styles.notice} role="status">
          <span>
            <Check size={17} /> {saved.participant_name} · получено{" "}
            {rub(cents(saved.received.amount))}
          </span>
          <Button icon={Undo2} loading={undoing} size="sm" onClick={() => void undo(saved)}>
            Отменить
          </Button>
          {failure && <p role="alert">{failure}</p>}
        </div>
      )}
      {historyTab ? (
        payments?.length ? (
          <ul className={styles.list} aria-label="История оплат">
            {payments.map((payment) => (
              <PaymentEntry
                key={payment.id}
                entry={{ payment }}
                timezone={timezone}
                onRecorded={mark}
              />
            ))}
          </ul>
        ) : history.isPending ? (
          <StatusPanel tone="loading" title="Загружаем оплаты…" />
        ) : history.data ? (
          <p>Нет оплат за выбранный месяц.</p>
        ) : null
      ) : balances.data?.length ? (
        <ul className={styles.list} aria-label="Ожидают оплаты">
          {balances.data
            .slice()
            .reverse()
            .map((balance) => (
              <PaymentEntry
                key={balance.lesson_id + balance.card_id}
                entry={{ balance }}
                timezone={timezone}
                onRecorded={mark}
              />
            ))}
        </ul>
      ) : balances.isPending ? (
        <StatusPanel tone="loading" title="Загружаем остатки…" />
      ) : balances.data ? (
        <p>Все проведённые занятия оплачены.</p>
      ) : null}
      <LessonSheet
        lesson={opened}
        timeZone={timezone}
        card={null}
        onClose={() => open(null)}
        onChanged={() => {
          open(null);
          void cache.invalidate(keys.schedule, keys.payments);
        }}
        onConflict={() => {
          open(null);
          void cache.invalidate(keys.schedule, keys.payments);
        }}
      />
    </section>
  );
}
