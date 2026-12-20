import { Badge } from "@/shared/ui/kit/badge";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import { barHeightPercent, weekLoadPercent, weekTotal } from "../../scheduling/model/week";
import type { WeekPlan } from "../../../shared/cabinet/model/types";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import { cx } from "../../../shared/cabinet/ui/cx";
import { scheduleHref } from "../../scheduling/ui/use-schedule-url";
import { OverviewSection } from "./overview-section";
import styles from "./overview.module.css";

const text = cabinet.teacher.overview.week;

export function WeekCard({
  week,
  today,
  showCapacity = true,
  showIcon = false,
}: {
  week: WeekPlan;
  today: string;
  showCapacity?: boolean;
  showIcon?: boolean;
}) {
  const total = weekTotal(week.days);
  const summary = (
    <p className={styles.weekTotal}>
      <strong>{total}</strong>
      <span>{text.lessons(total)}</span>
    </p>
  );
  return (
    <OverviewSection
      title={text.title}
      icon={showIcon ? "weekly-load" : undefined}
      action={
        showCapacity ? (
          <Badge className="bg-[var(--main-highlight)] text-primary">
            {text.load(weekLoadPercent(week.days, week.capacity))}
          </Badge>
        ) : (
          summary
        )
      }
    >
      {showCapacity && summary}
      <ol className={styles.chart} aria-label={text.chartLabel}>
        {week.days.map((day) => (
          <li key={day.date}>
            <CabinetLink
              href={scheduleHref("day", day.date, today)}
              className={styles.barLink}
              aria-label={text.barLabel(day.label, day.lessons)}
            >
              <span aria-hidden="true">{day.lessons}</span>
              <span
                className={cx(styles.bar, day.today && styles.barToday)}
                data-zero={day.lessons === 0}
                style={{ height: `${barHeightPercent(day.lessons, week.days) * 0.65}%` }}
                aria-hidden="true"
              />
              <span aria-hidden="true">{day.label}</span>
            </CabinetLink>
          </li>
        ))}
      </ol>
    </OverviewSection>
  );
}
