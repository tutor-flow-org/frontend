import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FlagTriangleRight,
  Home,
  Layers,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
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
                const Icon = mainIcons[item.icon];
                return <Icon size={20} aria-hidden="true" />;
              })()}
              {item.label}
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
