import { AssistantSoon } from "../../ai/ui/assistant-soon";
import type { ReactNode } from "react";
import { teacherRoutes } from "../../../config/routes";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import { Tabs } from "../../../shared/cabinet/ui/tabs";
import { StudyHeading } from "./study-heading";
export type TasksTab = "create" | "bank" | "mine";
import styles from "./tasks.module.css";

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
      <AssistantSoon />
      <CabinetDetails title="Подробнее: тесты и выданные работы">
        <nav aria-label="Дополнительные разделы заданий" className="flex flex-wrap gap-4">
          <CabinetLink href={teacherRoutes.tests}>Интерактивные тесты</CabinetLink>
          <CabinetLink href={teacherRoutes.works}>Назначенные работы</CabinetLink>
        </nav>
      </CabinetDetails>
    </div>
  );
}
