import type { ReactNode } from "react";
import styles from "./overview.module.css";

export function OverviewSection({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: "upcoming-lessons" | "attention" | "weekly-load";
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2>
          {icon && (
            <img
              className={styles.sectionArt}
              src={`/cabinet/dashboard/${icon}.svg`}
              width="56"
              height="56"
              alt=""
              aria-hidden="true"
            />
          )}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}
