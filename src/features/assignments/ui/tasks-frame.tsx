import type { ReactNode } from "react";
import {
  FolderOpen,
  Plus,
  ArrowLeft,
  ArrowRight,
  Search,
  Sparkles,
  FilePenLine,
} from "lucide-react";
import { teacherRoutes } from "@/config/routes";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import styles from "./tasks.module.css";
import s from "./shelf.module.css";

export type TasksTab = "create" | "mine" | "bank" | "issued";
const tabs = [
  { id: "issued", label: "Выдано", href: teacherRoutes.tasksCreate },
  { id: "mine", label: "Черновики", href: teacherRoutes.tasksMine },
  { id: "bank", label: "Банк", href: teacherRoutes.tasksBank },
];

export function TasksFrame({
  tab,
  children,
  query,
  onQuery,
  materials,
  onAI,
  resume,
}: {
  tab: TasksTab;
  children: ReactNode;
  query: string;
  onQuery: (text: string) => void;
  materials: boolean;
  onAI: () => void;
  resume?: (() => void) | undefined;
}) {
  const issued = tab === "issued";
  const lists = issued || (tab === "mine" && !materials);
  return (
    <div className={styles.page}>
      <header className={styles.workspaceHeading}>
        <h1>Задания</h1>
        {tab === "create" || materials ? (
          <CabinetLink href={teacherRoutes.tasksBank} className={s.link}>
            <ArrowLeft size={16} />К банку
          </CabinetLink>
        ) : (
          <CabinetLink className={s.create} href={teacherRoutes.tests + "?new=1&from=" + tab}>
            <Plus size={17} />
            Создать
          </CabinetLink>
        )}
      </header>
      <div className={styles.workspaceNav}>
        <div className={styles.tabs}>
          <Tabs
            label="Раздел заданий"
            selectedId={materials ? "bank" : tab === "create" ? "mine" : tab}
            items={tabs}
          />
        </div>
        {lists ? (
          <label className={s.find}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label={issued ? "Работа или ученик" : "Поиск по названию"}
              placeholder={issued ? "Работа или ученик" : "Найти по названию"}
              maxLength={120}
              value={query}
              onChange={(event) => onQuery(event.target.value)}
            />
          </label>
        ) : (
          !materials && (
            <CabinetLink className={s.link} href={teacherRoutes.tasksMine + "?materials=1"}>
              <FolderOpen size={17} />
              Мои материалы
            </CabinetLink>
          )
        )}
      </div>
      {children}
      {lists && (
        <footer className={s.foot}>
          <button type="button" className={s.link} onClick={onAI}>
            <Sparkles size={16} />
            Составить с ИИ
          </button>
          {issued ? (
            resume ? (
              <button className={s.link} type="button" onClick={resume}>
                <FilePenLine size={16} />
                Продолжить черновик
              </button>
            ) : (
              <CabinetLink className={s.link} href={teacherRoutes.tasksMine}>
                <FilePenLine size={16} />
                Продолжить черновик
              </CabinetLink>
            )
          ) : (
            <CabinetLink className={s.link} href={teacherRoutes.tasksCreate}>
              К выданным
              <ArrowRight size={16} />
            </CabinetLink>
          )}
        </footer>
      )}
    </div>
  );
}
