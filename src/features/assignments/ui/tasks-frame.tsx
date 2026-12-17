import type { ReactNode } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import { Tabs } from "../../../shared/cabinet/ui/tabs";
import { StudyHeading } from "./study-heading";
import styles from "./tasks.module.css";

export type TasksTab = "create" | "bank" | "mine";

export function TasksFrame({ tab, children }: { tab: TasksTab; children: ReactNode }) {
  const ids = ["create", "bank", "mine"];
  return (
    <div className={styles.page}>
      <StudyHeading title={cabinet.teacher.tasks.title} />
      <div className={styles.tabs}>
        <Tabs
          label={cabinet.teacher.tasks.tabsLabel}
          selectedId={tab}
          items={cabinet.teacher.tasks.tabs.map((item, index) => ({
            id: ids[index]!,
            label: item.label,
            href: item.path,
          }))}
        />
      </div>

      {children}
    </div>
  );
}
