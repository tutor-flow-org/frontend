import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { teacherRoutes, studentRoutes } from "../../config/routes";
import { CabinetShell } from "../../shared/cabinet/layout/cabinet-shell";
import { CabinetSurface } from "../../shared/cabinet/cabinet-surface";
import { RouteLoading } from "../route-loading";
import { SessionGate } from "../../shared/cabinet/session/session-gate";
import { SoonPage } from "../../shared/cabinet/session/soon-page";
const GroupsPage = lazy(() =>
  import("../../pages/teacher/groups-page").then((m) => ({ default: m.GroupsPage })),
);
const OverviewPage = lazy(() =>
  import("../../pages/teacher/overview-page").then((m) => ({ default: m.OverviewPage })),
);
const SchedulePage = lazy(() =>
  import("../../pages/teacher/schedule-page").then((m) => ({ default: m.SchedulePage })),
);
const StudentsPage = lazy(() =>
  import("../../pages/teacher/students-page").then((m) => ({ default: m.StudentsPage })),
);
const TestsPage = lazy(() =>
  import("../../pages/teacher/tests-page").then((m) => ({ default: m.TestsPage })),
);
const WorksPage = lazy(() =>
  import("../../pages/teacher/works-page").then((m) => ({ default: m.WorksPage })),
);
const AssignmentsPage = lazy(() =>
  import("../../pages/teacher/assignments-page").then((m) => ({
    default: m.AssignmentsPage,
  })),
);
const SettingsPage = lazy(() =>
  import("../../pages/teacher/settings-page").then((m) => ({ default: m.SettingsPage })),
);
const FinancePage = lazy(() =>
  import("../../pages/teacher/finance-page").then((m) => ({ default: m.FinancePage })),
);
const ReviewPage = lazy(() =>
  import("../../pages/teacher/review-page").then((m) => ({ default: m.ReviewPage })),
);
const NotificationInbox = lazy(() =>
  import("../../features/notifications/notification-inbox").then((m) => ({
    default: m.NotificationInbox,
  })),
);

const screens: Record<string, () => ReactNode> = {
  [teacherRoutes.tests]: () => <TestsPage />,
  [teacherRoutes.works]: () => <WorksPage />,
  [teacherRoutes.settings]: () => <SettingsPage />,
  [teacherRoutes.overview]: () => <OverviewPage />,
  [teacherRoutes.schedule]: () => <SchedulePage />,
  [teacherRoutes.students]: () => <StudentsPage />,
  [teacherRoutes.groups]: () => <GroupsPage />,
  [teacherRoutes.tasksCreate]: () => <AssignmentsPage tab="create" />,
  [teacherRoutes.tasksBank]: () => <AssignmentsPage tab="bank" />,
  [teacherRoutes.tasksMine]: () => <AssignmentsPage tab="mine" />,
  [teacherRoutes.review]: () => <ReviewPage />,
  [teacherRoutes.finance]: () => <FinancePage />,
  [teacherRoutes.notifications]: () => <NotificationInbox cabinetRole="teacher" />,
  [studentRoutes.home]: () => <SoonPage section="student" />,
  [studentRoutes.tasks]: () => <SoonPage section="student" />,
  [studentRoutes.materials]: () => <SoonPage section="student" />,
  [studentRoutes.trainer]: () => <SoonPage section="student" />,
  [studentRoutes.exam]: () => <SoonPage section="student" />,
  [studentRoutes.progress]: () => <SoonPage section="student" />,
};

export function CabinetApp({ pathname }: { pathname: string }) {
  useEffect(() => {
    const previous = document.title;
    document.title = "TutorFlow — кабинет";
    return () => {
      document.title = previous;
    };
  }, []);

  const screen = screens[pathname];
  return (
    <CabinetSurface>
      <SessionGate>
        <CabinetShell pathname={pathname}>
          <Suspense fallback={<RouteLoading />}>{screen?.()}</Suspense>
        </CabinetShell>
      </SessionGate>
    </CabinetSurface>
  );
}
