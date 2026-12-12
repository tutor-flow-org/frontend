import type { BusyPeriod } from "../model/calendar-busy";
import { formatLongDay } from "../../../shared/dates/dates";

export function CalendarBusyList({ periods }: { periods: BusyPeriod[] }) {
  if (!periods.length) return null;
  return (
    <section className="my-4 rounded-2xl border bg-secondary/60 p-4" aria-label="Личная занятость">
      <h2 className="m-0 text-base font-bold">Личная занятость</h2>
      <ul className="mt-3 grid list-none gap-2 p-0">
        {periods.map((period) => (
          <li className="text-sm" key={period.id}>
            {formatLongDay(period.date)} · {period.start}–{period.end}
          </li>
        ))}
      </ul>
    </section>
  );
}
