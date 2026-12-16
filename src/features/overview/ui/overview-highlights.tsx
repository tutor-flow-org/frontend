import { CalendarDays, ClipboardCheck, Clock3, Wallet } from "lucide-react";
import { teacherRoutes } from "../../../config/routes";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { TeacherOverview } from "../../../shared/cabinet/model/types";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import styles from "./overview.module.css";

const text = cabinet.teacher.overview.stats;

export function OverviewHighlights({
  data,
  waiting,
  freeWindowsCount = data.week.freeWindows.length,
  publicationCount,
  unpaidCount,
  loading,
  illustrated = false,
}: {
  data: TeacherOverview;
  waiting: number | string | null;
  freeWindowsCount?: number | null;
  publicationCount?: number | null;
  unpaidCount?: number | null;
  loading?: { reviews: boolean; publications: boolean; payments: boolean };
  illustrated?: boolean;
}) {
  const left = data.today.filter(
    (row) => !row.past && (!row.outcome || row.outcome === "scheduled"),
  ).length;
  const metrics = [
    {
      label: text.today,
      value: data.today.length,
      note: text.todayNote(left),
      icon: CalendarDays,
      art: "lessons-today",
      href: teacherRoutes.schedule,
      loading: false,
    },
    {
      label: text.review,
      value: waiting,
      note: text.reviewNote,
      icon: ClipboardCheck,
      art: "pending-review",
      href: teacherRoutes.review,
      loading: loading?.reviews,
    },
    {
      label: publicationCount === undefined ? text.windows : "Доступные часы",
      value: publicationCount === undefined ? freeWindowsCount : publicationCount,
      note: publicationCount === undefined ? text.windowsNote : "активных публикаций для записи",
      icon: Clock3,
      art: "available-hours",
      loading: loading?.publications,
      href:
        publicationCount === undefined
          ? teacherRoutes.schedule
          : `${teacherRoutes.schedule}#teacher-availability`,
    },
  ];
  if (unpaidCount !== undefined) {
    metrics.push({
      label: "Ожидают оплаты",
      value: unpaidCount,
      note: "уроки с остатком",
      icon: Wallet,
      art: "",
      href: `${teacherRoutes.finance}#outstanding`,
      loading: loading?.payments,
    });
  }
  return (
    <div
      className={
        unpaidCount === undefined ? styles.metrics : `${styles.metrics} ${styles.withPayments}`
      }
    >
      {metrics.map(({ label, value, note, icon: Icon, href, art, loading }) => (
        <CabinetLink key={label} href={href} className={styles.metric}>
          {illustrated && art ? (
            <img
              className={styles.metricArt}
              src={`/cabinet/dashboard/${art}.svg`}
              width="84"
              height="84"
              alt=""
              aria-hidden="true"
            />
          ) : (
            <span className={styles.metricIcon}>
              <Icon aria-hidden="true" />
            </span>
          )}
          <span>
            <span className={styles.metricLabel}>{label}</span>
            <span className={styles.metricValue}>
              <b>{value ?? "—"}</b>
              <small>
                / {value === null ? (loading ? "Загрузка…" : "Данные пока недоступны") : note}
              </small>
            </span>
          </span>
        </CabinetLink>
      ))}
    </div>
  );
}
