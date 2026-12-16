import { useState } from "react";
import { teacherRoutes } from "../../config/routes";
import { useSession } from "../../shared/cabinet/session/session-context";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { Button } from "../../shared/cabinet/ui/button";
import { Input } from "../../shared/ui/kit/input";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { addMonths } from "../../shared/dates/dates";
import { nowIn } from "../../shared/dates/zoned";
import { lessonPayments, type ReceivableCursor } from "../../features/finance/api/lesson-payments";
import { PaymentEntry } from "../../features/finance/ui/payment-entry";
import styles from "../../features/finance/ui/finance.module.css";

export function FinancePage() {
  const { timezone } = useSession();
  const [month, setMonth] = useState(() => nowIn(timezone).today.slice(0, 7));
  const [pages, setPages] = useState<ReceivableCursor[]>([]);
  const start = `${month}-01`;
  const end = addMonths(start, 1);
  const cursor = pages.at(-1) ?? null;
  const outstanding = useSessionQuery(keys.outstandingPayments(cursor), (signal) =>
    lessonPayments.outstanding(cursor, signal),
  );
  const history = useSessionQuery(keys.monthPayments(start, end), (signal) =>
    lessonPayments.history(start, end, signal),
  );
  const rows = history.data
    ? [...history.data].sort(
        (a, b) =>
          (b.received_on ?? b.starts_at.slice(0, 10)).localeCompare(
            a.received_on ?? a.starts_at.slice(0, 10),
          ) || b.starts_at.localeCompare(a.starts_at),
      )
    : undefined;
  const next = outstanding.data?.next_after;

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <h1>Финансы</h1>
        <CabinetLink href={teacherRoutes.schedule}>Перейти к урокам</CabinetLink>
      </header>
      <section id="outstanding" aria-labelledby="outstanding-title" className="grid gap-3">
        <h2 id="outstanding-title" className="text-xl font-bold">
          Ожидают оплаты
        </h2>
        {outstanding.isError ? (
          <div role="alert">
            <p>{describeError(outstanding.error)}</p>
            <Button onClick={() => void outstanding.refetch()}>Повторить загрузку остатков</Button>
          </div>
        ) : !outstanding.data ? (
          <p role="status">Загружаем остатки…</p>
        ) : outstanding.data.items.length === 0 ? (
          <p>
            {pages.length
              ? "На этой странице больше нет занятий."
              : "Занятий с остатком к оплате нет."}
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {outstanding.data.items.map((balance) => (
              <PaymentEntry
                key={`${balance.lesson_id}:${balance.card_id}`}
                entry={{ balance }}
                timezone={timezone}
              />
            ))}
          </ul>
        )}
        {(pages.length > 0 || next) && (
          <div className="flex flex-wrap gap-2">
            {pages.length > 0 && (
              <Button onClick={() => setPages((current) => current.slice(0, -1))}>
                Предыдущая страница
              </Button>
            )}
            {next && (
              <Button onClick={() => setPages((current) => [...current, next])}>
                Следующая страница
              </Button>
            )}
          </div>
        )}
      </section>
      <section aria-labelledby="payment-history-title" className="grid gap-3">
        <h2 id="payment-history-title" className="text-xl font-bold">
          История поступлений
        </h2>
        <label className="grid w-fit gap-1 text-sm font-bold" htmlFor="payments-month">
          Месяц поступлений
          <Input
            id="payments-month"
            type="month"
            value={month}
            onChange={(event) => {
              if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value);
            }}
          />
        </label>
        {history.isError ? (
          <div role="alert">
            <p>{describeError(history.error)}</p>
            <Button onClick={() => void history.refetch()}>Повторить загрузку истории</Button>
          </div>
        ) : !rows ? (
          <p role="status">Загружаем поступления…</p>
        ) : rows.length === 0 ? (
          <p>Поступлений за выбранный месяц пока нет.</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {rows.map((payment) => (
              <PaymentEntry key={payment.id} entry={{ payment }} timezone={timezone} />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
