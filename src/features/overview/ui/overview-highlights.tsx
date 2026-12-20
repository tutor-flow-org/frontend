import { CalendarDays, ClipboardCheck, Wallet } from "lucide-react";
import { teacherRoutes } from "../../../config/routes";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { TeacherOverview } from "../../../shared/cabinet/model/types";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import styles from "./overview.module.css";

const text = cabinet.teacher.overview.stats;

type Props = {
  data: TeacherOverview;
  waiting: number | string | null;
  loading?: { reviews: boolean; payments: boolean };
} & ({ unpaidCount: number | null } | { debtorCount: number });

export function OverviewHighlights(props: Props) {
  const { data, waiting, loading } = props;
  const left = data.today.filter(
    (row) => !row.past && (!row.outcome || row.outcome === "scheduled"),
  ).length;
  // Старое демо считает должников, рабочий API — занятия с остатком.
  const payments =
    "unpaidCount" in props
      ? {
          label: "Ожидают оплаты",
          value: props.unpaidCount,
          note: text.unpaidNote(props.unpaidCount ?? 0),
          href: `${teacherRoutes.finance}#outstanding`,
        }
      : {
          label: text.debt,
          value: props.debtorCount,
          note: text.debtNote(props.debtorCount),
          href: teacherRoutes.finance,
        };
  const metrics = [
    {
      label: text.today,
      value: data.today.length,
      note: text.todayNote(left),
      icon: CalendarDays,
      href: teacherRoutes.schedule,
      loading: false,
    },
    {
      label: text.review,
      value: waiting,
      note: text.reviewNote(waiting),
      icon: ClipboardCheck,
      href: teacherRoutes.review,
      loading: loading?.reviews,
    },
    { ...payments, icon: Wallet, loading: loading?.payments },
  ];
  return (
    <div className={styles.metrics}>
      {metrics.map(({ label, value, note, icon: Icon, href, loading }) => (
        <CabinetLink key={label} href={href} className={styles.metric}>
          <span className={styles.metricIcon}>
            <Icon aria-hidden="true" />
          </span>
          <span>
            <span className={styles.metricLabel}>{label}</span>
            <span className={styles.metricValue}>
              <b>{value ?? "—"}</b>
              <small>
                {value === null ? (loading ? "Загрузка…" : "Данные пока недоступны") : note}
              </small>
            </span>
          </span>
        </CabinetLink>
      ))}
    </div>
  );
}
