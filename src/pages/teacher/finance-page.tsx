import { CalendarDays, ReceiptText, Wallet } from "lucide-react";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { PageHead } from "../../shared/cabinet/ui/page-head";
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
      <PageHead
        title="Финансы"
        actions={
          <CabinetLink
            className="inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-bold text-primary no-underline hover:bg-accent"
            href={teacherRoutes.schedule}
          >
            <CalendarDays size={18} aria-hidden="true" />К расписанию
          </CabinetLink>
        }
      />
      <section
        id="outstanding"
        aria-labelledby="outstanding-title"
        className="grid min-w-0 gap-4 rounded-3xl border bg-card p-4 sm:p-6"
      >
        <h2 id="outstanding-title" className="m-0 text-xl font-extrabold">
          Ожидают оплаты
        </h2>
        {outstanding.isError ? (
          <StatusPanel
            tone="error"
            title="Не удалось загрузить остатки"
            text={describeError(outstanding.error)}
            action={
              <Button loading={outstanding.isFetching} onClick={() => void outstanding.refetch()}>
                Повторить загрузку остатков
              </Button>
            }
          />
        ) : !outstanding.data ? (
          <StatusPanel tone="loading" title="Загружаем остатки…" />
        ) : outstanding.data.items.length === 0 ? (
          <StatusPanel
            icon={<Wallet />}
            title={
              pages.length ? "На этой странице больше нет занятий" : "Нет неоплаченных занятий"
            }
            text={
              pages.length
                ? "Вернитесь на предыдущую страницу."
                : "Когда вы отметите платное занятие как проведённое, здесь можно будет записать оплату."
            }
          />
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
      <section
        aria-labelledby="payment-history-title"
        className="grid min-w-0 gap-4 rounded-3xl border bg-card p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="payment-history-title" className="m-0 text-xl font-extrabold">
            История поступлений
          </h2>
          <label className="grid w-fit gap-1 text-sm font-bold" htmlFor="payments-month">
            Месяц поступлений
            <Input
              id="payments-month"
              className="min-h-11 border-muted-foreground"
              type="month"
              value={month}
              onChange={(event) => {
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value))
                  setMonth(event.target.value);
              }}
            />
          </label>
        </div>
        {history.isError ? (
          <StatusPanel
            tone="error"
            title="Не удалось загрузить историю"
            text={describeError(history.error)}
            action={
              <Button loading={history.isFetching} onClick={() => void history.refetch()}>
                Повторить загрузку истории
              </Button>
            }
          />
        ) : !rows ? (
          <StatusPanel tone="loading" title="Загружаем поступления…" />
        ) : rows.length === 0 ? (
          <StatusPanel
            icon={<ReceiptText />}
            title="За выбранный месяц поступлений нет"
            text="Выберите другой месяц, чтобы посмотреть предыдущие оплаты."
          />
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
