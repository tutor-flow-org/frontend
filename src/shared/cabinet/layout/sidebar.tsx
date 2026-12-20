import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FlagTriangleRight,
  FolderOpen,
  Home,
  Layers,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useStudentWorkspace } from "@/features/learning/model/use-student-workspace";
import { canContinueWork } from "@/features/learning/model/next-step";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { env } from "../../../config/env";
import { cabinet, type Role, type IconName, type NavItem } from "../content/cabinet.ru";
import { CabinetLink } from "../ui/cabinet-link";
import { NavigationPanel } from "./navigation-panel";
import { parentRoutes, routes, studentRoutes, teacherRoutes } from "../../../config/routes";
import { isCabinetActive } from "../navigation";
import styles from "./layout.module.css";

type Props = {
  role: Role;
  pathname: string;
  mobile: boolean;
  onClose: () => void;
  waiting: number;
};

function isActive(pathname: string, path: string, prefix?: string) {
  return prefix ? pathname.startsWith(prefix) : pathname === path;
}

function StudentCount({ materials = false }: { materials?: boolean }) {
  const { worksQuery, cardsQuery } = useStudentWorkspace(false);
  const { instant } = useZonedNow("UTC", !materials);
  if (!worksQuery.data || worksQuery.isError || cardsQuery.isError) return null;
  const count = materials
    ? worksQuery.data.reduce(
        (sum, w) => sum + (w.materials?.filter((m) => !m.opened).length ?? 0),
        0,
      )
    : worksQuery.data.filter((work) => !work.library_only && canContinueWork(work, instant)).length;
  return count > 0 ? (
    <span className={styles.taskCount} aria-hidden="true">
      {count}
    </span>
  ) : null;
}

export function Sidebar({ role, pathname, mobile, onClose, waiting }: Props) {
  const parent = isCabinetActive(pathname, routes.parentCabinet);
  const items: NavItem[] = parent
    ? [
        { path: routes.parentCabinet, label: "Главная", icon: "home" },
        { path: parentRoutes.schedule, label: "Расписание", icon: "calendar" },
      ]
    : role === "student" && !env.demo
      ? [
          { path: studentRoutes.home, label: "Главная", icon: "home" },
          { path: studentRoutes.schedule, label: "Расписание", icon: "calendar" },
          { path: studentRoutes.tasks, label: "Задания", icon: "tasks" },
          { path: studentRoutes.materials, label: "Материалы", icon: "book" },
        ]
      : cabinet.nav[role];
  const mainIcons: Record<IconName, LucideIcon> = {
    home: Home,
    calendar: CalendarDays,
    users: Users,
    tasks: Layers,
    check: ClipboardCheck,
    money: Wallet,
    book: BookOpen,
    bolt: Zap,
    flag: FlagTriangleRight,
    chart: ChartColumn,
  };

  return (
    <NavigationPanel mobile={mobile}>
      <nav className={styles.nav} aria-label={cabinet.shell.menuLabel}>
        {items
          .filter((item) => item.path !== teacherRoutes.groups)
          .map((item) => (
            <CabinetLink
              key={item.path}
              href={item.path}
              aria-current={isActive(pathname, item.path, item.matchPrefix) ? "page" : undefined}
              onClick={onClose}
            >
              {(() => {
                const Icon =
                  item.path === studentRoutes.materials && !env.demo
                    ? FolderOpen
                    : mainIcons[item.icon];
                return <Icon size={20} aria-hidden="true" />;
              })()}
              {item.label}
              {!env.demo &&
                item.path === studentRoutes.tasks &&
                (pathname === studentRoutes.home ||
                  pathname === studentRoutes.tasks ||
                  pathname === studentRoutes.schedule ||
                  pathname === studentRoutes.materials) && <StudentCount />}
              {!env.demo && item.path === studentRoutes.materials && <StudentCount materials />}
              {env.demo && (item.path === teacherRoutes.review ? waiting > 0 : item.badge) && (
                <span className={styles.count}>
                  {item.path === teacherRoutes.review ? waiting : item.badge}
                </span>
              )}
            </CabinetLink>
          ))}
      </nav>
    </NavigationPanel>
  );
}
