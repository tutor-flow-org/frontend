import type { ReactNode } from "react";
import { Sheet } from "../../ui/kit/sheet";
import { useCabinetMenu } from "../use-cabinet-menu";
import { cabinet } from "../content/cabinet.ru";
import { NotificationsProvider } from "../ui/notifications";
import { studentRoutes, teacherRoutes } from "../../../config/routes";
import { cx } from "../ui/cx";
import { roleOfPath } from "./role-of-path";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import styles from "./layout.module.css";

export function CabinetShell({
  pathname,
  children,
  waiting = 0,
  afterContent,
}: {
  pathname: string;
  children: ReactNode;
  waiting?: number;
  afterContent?: ReactNode;
}) {
  const menu = useCabinetMenu();
  const role = roleOfPath(pathname);
  const isStudentHome = pathname === studentRoutes.home;
  const isStudentCabinet = isStudentHome || pathname.startsWith(`${studentRoutes.home}/`);
  const isStudio = [
    teacherRoutes.tasksCreate,
    teacherRoutes.tasksBank,
    teacherRoutes.tasksMine,
    teacherRoutes.tests,
    teacherRoutes.works,
    teacherRoutes.review,
  ].some((path) => pathname === path);

  return (
    <NotificationsProvider>
      <Sheet open={menu.open} onOpenChange={menu.setOpen}>
        <div
          className={cx(
            styles.app,
            pathname === teacherRoutes.overview && styles.teacherDashboard,
            (pathname === teacherRoutes.overview ||
              pathname === teacherRoutes.schedule ||
              pathname === teacherRoutes.students ||
              pathname === teacherRoutes.groups ||
              pathname === teacherRoutes.finance ||
              isStudio) &&
              styles.home,
            pathname === teacherRoutes.schedule && styles.schedule,
            pathname === teacherRoutes.students && styles.students,
            pathname === teacherRoutes.finance && styles.finance,
            isStudio && styles.studio,
            isStudentCabinet && styles.studentNav,
            isStudentHome && styles.studentMain,
          )}
        >
          <a className={styles.skip} href="#cabinet-main">
            {cabinet.shell.skip}
          </a>
          <Topbar role={role} pathname={pathname} menuOpen={menu.open} />
          <Sidebar
            role={role}
            pathname={pathname}
            mobile={menu.mobile}
            onClose={menu.close}
            waiting={waiting}
          />
          <div className={styles.main}>
            <main id="cabinet-main" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </Sheet>
      {afterContent}
    </NotificationsProvider>
  );
}
