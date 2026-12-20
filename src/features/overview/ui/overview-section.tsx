import { Bell, CalendarDays, ChartColumn } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./overview.module.css";

const icons = { "upcoming-lessons": CalendarDays, attention: Bell, "weekly-load": ChartColumn };

export function OverviewSection({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: keyof typeof icons;
  action?: ReactNode;
  children: ReactNode;
}) {
  const Icon = icon && icons[icon];
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2>
          {Icon && <Icon aria-hidden="true" size={23} strokeWidth={1.9} />}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}
