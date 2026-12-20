import type { ReactNode } from "react";
import { FolderOpen, Plus, ArrowLeft } from "lucide-react";
import { teacherRoutes } from "@/config/routes";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import styles from "./tasks.module.css";

export type TasksTab = "create" | "mine" | "bank" | "issued";
const tabs = [
  { id: "issued", label: "Выдано", href: teacherRoutes.tasksCreate },
  { id: "mine", label: "Черновики", href: teacherRoutes.tasksMine },
  { id: "bank", label: "Банк", href: teacherRoutes.tasksBank },
];

export function TasksFrame({
  tab,
  children,
  onCreate,
  activeDraft,
}: {
  tab: TasksTab;
  children: ReactNode;
  onCreate: () => void;
  activeDraft: boolean;
}) {
  return (
    <div className={styles.page}>
      <header className={styles.workspaceHeading}>
        <h1>Задания</h1>
        {tab === "create" ? (
          <CabinetLink
            href={teacherRoutes.tasksBank}
            className="inline-flex items-center gap-2 text-sm font-bold text-primary"
          >
            <ArrowLeft size={16} />К банку
          </CabinetLink>
        ) : (
          <Button variant="primary" icon={Plus} onClick={onCreate}>
            {activeDraft ? "Новая работа" : "Создать"}
          </Button>
        )}
      </header>
      <div className={styles.workspaceNav}>
        <div className={styles.tabs}>
          <Tabs label="Раздел заданий" selectedId={tab === "create" ? "mine" : tab} items={tabs} />
        </div>
        <CabinetLink
          className="inline-flex items-center gap-2 text-sm font-bold text-primary"
          href={teacherRoutes.tasksMine + "?materials=1"}
        >
          <FolderOpen size={17} />
          Мои материалы
        </CabinetLink>
      </div>
      {children}
    </div>
  );
}
