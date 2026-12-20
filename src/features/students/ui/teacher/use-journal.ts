import { useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { addDays } from "@/shared/dates/dates";
import { zonedDayStart } from "@/shared/dates/zoned";
import { lessonsApi } from "../../../scheduling/api/lessons";
import { worksApi } from "../../../assignments/api/works";
import { outstandingByCard } from "../../../finance/api/lesson-payments";
import type { TeacherCard } from "../../api/students";
import { buildJournal } from "../../model/live-journal";
import type { JournalPeriod } from "../students-journal";

export function useJournal(cards: TeacherCard[], timezone: string, period: JournalPeriod) {
  const enabled = cards.length > 0;
  const { today, instant } = useZonedNow(timezone, enabled);
  // Один календарный интервал для всех учеников и обоих периодов, включая ближайшие 30 дней.
  const from = zonedDayStart(addDays(today, -30), timezone);
  const to = zonedDayStart(addDays(today, 31), timezone);
  const lessons = useSessionQuery(
    keys.lessons(from, to),
    (signal) => lessonsApi.list(from, to, signal),
    enabled,
  );
  const works = useSessionQuery(keys.workList(), (signal) => worksApi.list({}, signal), enabled);
  const invoices = useSessionQuery(keys.allOutstanding, outstandingByCard, enabled);
  const sources = [
    { name: "занятия", query: lessons },
    { name: "задания", query: works },
    { name: "оплаты", query: invoices },
  ];
  const failures = sources.filter((s) => s.query.isError);
  const rows = buildJournal(cards, lessons.data ?? [], works.data, invoices.data, {
    today,
    instant,
    timezone,
    period,
  });
  return {
    today,
    rows,
    loading: enabled && sources.some((s) => s.query.isPending),
    scheduleLoaded: !!lessons.data,
    scheduleFailed: lessons.isError,
    worksLoaded: !!works.data,
    failed: failures.map((s) => s.name).join(", "),
    retry: () => failures.forEach((s) => void s.query.refetch()),
  };
}
