import { useLayoutEffect, useRef, useState } from "react";
import { Wallet, CalendarCheck, Clock3, ChevronLeft, ChevronRight } from "lucide-react";
import { initialsOf } from "../../students/model/new-student";
import {
  byStudent,
  change,
  label,
  rub,
  shift,
  timeline,
  type Month,
  type Period,
} from "../model/income";
import type { LessonPayment } from "../api/lesson-payments";
import styles from "./ledger.module.css";

type Props = {
  months: Month[];
  selected: string;
  current: string;
  onPick: (month: string) => void;
  today: number | undefined;
  outstanding: number | undefined;
  pending: number | undefined;
  payments: LessonPayment[] | undefined;
};

export function IncomeReport({
  months,
  selected,
  current,
  onPick,
  today,
  outstanding,
  pending,
  payments,
}: Props) {
  const [preferred, setPeriod] = useState<Period>(6);
  const period =
    preferred !== "all" && selected < shift(current, 1 - preferred) ? "all" : preferred;
  const [scrollable, setScrollable] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const chart = useRef<HTMLDivElement>(null);
  const rows = timeline(months, current, period);
  const picked =
    rows.find((row) => row.month === selected) ?? timeline(months, selected, 6).at(-1)!;
  const people = byStudent(payments ?? []);
  const diff = change(months, selected);
  const cap = Math.max(
    ...rows.map((row) => row.amount + (row.month === current ? (pending ?? 0) : 0)),
    1,
  );
  const average = rows.reduce((sum, row) => sum + row.amount, 0) / rows.length;
  useLayoutEffect(() => {
    const el = chart.current;
    if (!el) return;
    const active = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    const reveal = () => {
      const buttons = el.querySelectorAll("button");
      const width = Math.max(
        70,
        ...Array.from(buttons, (b) => (b.querySelector("b")?.offsetWidth ?? 0) + 14),
      );
      const visible = Math.min(buttons.length, Math.max(1, Math.floor(el.clientWidth / width)));
      el.style.setProperty("--month-width", String(el.clientWidth / visible) + "px");
      setScrollable(buttons.length > visible);
      if (!active) return;
      const delta = active.getBoundingClientRect().left - el.getBoundingClientRect().left;
      if (delta < 0 || delta + active.offsetWidth > el.clientWidth)
        el.scrollLeft += delta - el.clientWidth / 2 + active.offsetWidth / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    return () => observer.disconnect();
  }, [period, selected, current, months]);
  function scroll(direction: number) {
    const el = chart.current;
    if (el) el.scrollBy({ left: el.clientWidth * direction });
  }
  return (
    <>
      <div className={styles.stats}>
        <div>
          <Wallet />
          <small>Получено · {label(selected)}</small>
          <strong>{rub(picked.amount)}</strong>
          <small>
            {diff === null ? (
              "Нет поступлений за прошлый месяц"
            ) : (
              <>
                <b className={diff > 0 ? styles.up : diff < 0 ? styles.down : undefined}>
                  {diff > 0 ? "↑ " : diff < 0 ? "↓ " : ""}
                  {Math.abs(diff).toLocaleString("ru-RU")}%
                </b>{" "}
                к прошлому месяцу
              </>
            )}
          </small>
        </div>
        <div>
          <CalendarCheck />
          <small>Получено сегодня</small>
          <strong>{today === undefined ? "—" : rub(today)}</strong>
          <small>По дате поступления</small>
        </div>
        <div>
          <Clock3 />
          <small>Ждём оплаты</small>
          <strong>{outstanding === undefined ? "—" : rub(outstanding)}</strong>
          <small>За всё время</small>
        </div>
      </div>
      <div className={styles.charts}>
        <section className={styles.chartCard}>
          <div className={styles.line}>
            <h2>Доход по месяцам</h2>
            <div className={styles.switch} role="group" aria-label="Период графика">
              {([6, 12, "all"] as const).map((p) => (
                <button
                  type="button"
                  key={p}
                  aria-pressed={p === period}
                  onClick={() => {
                    setPeriod(p);
                    if (p !== "all" && selected < shift(current, 1 - p)) onPick(current);
                  }}
                >
                  {p === 6 ? "6 месяцев" : p === 12 ? "Год" : "Всё время"}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.legend}>
            <span>Получено</span>
            {!!pending && <span>Ждём за текущий месяц · {rub(pending)}</span>}
            {scrollable && (
              <div className={styles.step}>
                <button type="button" aria-label="Ранние месяцы" onClick={() => scroll(-1)}>
                  <ChevronLeft size={17} />
                </button>
                <button type="button" aria-label="Поздние месяцы" onClick={() => scroll(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
          <div ref={chart} className={styles.viewport}>
            <div className={styles.bars} role="group" aria-label="Выберите месяц">
              {rows.map(({ month, amount }) => {
                const extra = month === current ? (pending ?? 0) : 0;
                return (
                  <button
                    type="button"
                    key={month}
                    className={styles.col}
                    aria-pressed={selected === month}
                    aria-label={`${label(month)}, получено ${rub(amount)}${extra ? ", ожидается " + rub(extra) : ""}`}
                    onClick={() => onPick(month)}
                  >
                    <span className={styles.plot}>
                      <b>{rub(amount)}</b>
                      <span
                        className={styles.pillar}
                        style={{ height: `${((amount + extra) / cap) * 100}%` }}
                      >
                        <span style={{ height: `${(extra / (amount + extra || 1)) * 100}%` }} />
                        <span style={{ height: `${(amount / (amount + extra || 1)) * 100}%` }} />
                      </span>
                    </span>
                    <span>{label(month, true)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className={styles.metrics}>
            <div>
              В среднем в месяц<b>{rub(Math.round(average))}</b>
            </div>
            <div>
              Уроки · {label(selected, true)}
              <b>{picked.lessons}</b>
            </div>
            <div>
              Средний платёж
              <b>{picked.payments ? rub(Math.round(picked.amount / picked.payments)) : "—"}</b>
            </div>
          </div>
        </section>
        <section className={styles.chartCard}>
          <div className={styles.line}>
            <h2>Кто платил</h2>
            <small>{label(selected)}</small>
          </div>
          {!payments ? (
            <p>Нет данных о платежах</p>
          ) : people.length === 0 ? (
            <p>В этом месяце оплат нет</p>
          ) : (
            <>
              <ul className={styles.people}>
                {people.slice(0, expanded ? undefined : 6).map((person) => (
                  <li key={person.id}>
                    <span aria-hidden="true">{initialsOf(person.name)}</span>
                    <div>
                      <div className={styles.line}>
                        <b>{person.name}</b>
                        <b>{rub(person.value)}</b>
                      </div>
                      <div className={styles.track}>
                        <span>
                          <i
                            style={{ width: `${(person.value / (people[0]?.value || 1)) * 100}%` }}
                          />
                        </span>
                        <small>Платежей · {person.count}</small>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {people.length > 6 && (
                <button
                  type="button"
                  className="text-sm font-bold text-primary"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? "Свернуть" : "Все ученики · " + people.length}
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
