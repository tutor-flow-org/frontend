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
import { formatInstant } from "../../shared/dates/instant";
import { nowIn, zonedDayStart } from "../../shared/dates/zoned";
import { lessonPayments } from "../../features/finance/api/lesson-payments";
import { PaymentEntry } from "../../features/finance/ui/payment-entry";
import styles from "../../features/finance/ui/finance.module.css";

export function FinancePage() {
  const { timezone } = useSession();
  const [month, setMonth] = useState(() => nowIn(timezone).today.slice(0, 7));
  const first = `${month}-01`;
  const from = zonedDayStart(first, timezone);
  const to = zonedDayStart(addMonths(first, 1), timezone);
  const query = useSessionQuery(keys.monthPayments(from, to), (signal) =>
    lessonPayments.list(from, to, signal),
  );
  const rows = query.data
    ? [...query.data].sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
    : undefined;

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div className={styles.period}>
          <h1>Финансы</h1>
        </div>
        <CabinetLink href={teacherRoutes.schedule}>Перейти к урокам</CabinetLink>
      </header>
      <p className="m-0 text-sm text-muted-foreground">
        Чтобы записать полученную сумму, откройте нужное занятие и выберите «Оплаты за урок».
      </p>
      <label className="grid w-fit gap-1 text-sm font-bold" htmlFor="payments-month">
        Месяц занятий
        <Input
          id="payments-month"
          type="month"
          value={month}
          onChange={(event) => {
            if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value);
          }}
        />
      </label>
      {query.isError ? (
        <p role="alert">
          {describeError(query.error)}{" "}
          <Button onClick={() => void query.refetch()}>Повторить</Button>
        </p>
      ) : !rows ? (
        <p role="status">Загружаем оплаты…</p>
      ) : rows.length === 0 ? (
        <p>За занятия этого месяца записей об оплате пока нет.</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {rows.map((entry) => (
            <PaymentEntry
              key={entry.id}
              lessonId={entry.lesson_id}
              cardId={entry.card_id}
              name={entry.participant_name}
              amount={entry.received.amount}
              lessonLabel={formatInstant(entry.starts_at, timezone)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
