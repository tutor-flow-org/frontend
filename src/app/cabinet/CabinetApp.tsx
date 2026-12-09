import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { teacherRoutes, studentRoutes } from "../../config/routes";
import { CabinetShell } from "../../shared/cabinet/layout/CabinetShell";
import { CabinetSurface } from "../../shared/cabinet/CabinetSurface";
import { RouteLoading } from "../RouteLoading";
import { SessionGate } from "../../shared/cabinet/session/SessionGate";
import { SoonPage } from "../../shared/cabinet/session/SoonPage";
const LiveGroupsPage = lazy(() =>
  import("../../pages/teacher/LiveGroupsPage").then((m) => ({ default: m.LiveGroupsPage })),
);
const LiveOverviewPage = lazy(() =>
  import("../../pages/teacher/LiveOverviewPage").then((m) => ({ default: m.LiveOverviewPage })),
);
const LiveSchedulePage = lazy(() =>
  import("../../pages/teacher/LiveSchedulePage").then((m) => ({ default: m.LiveSchedulePage })),
);
const LiveStudentsPage = lazy(() =>
  import("../../pages/teacher/LiveStudentsPage").then((m) => ({ default: m.LiveStudentsPage })),
);
const LiveTestsPage = lazy(() =>
  import("../../pages/teacher/LiveTestsPage").then((m) => ({ default: m.LiveTestsPage })),
);
const LiveWorksPage = lazy(() =>
  import("../../pages/teacher/LiveWorksPage").then((m) => ({ default: m.LiveWorksPage })),
);
const LiveAssignmentsPage = lazy(() =>
  import("../../pages/teacher/LiveAssignmentsPage").then((m) => ({
    default: m.LiveAssignmentsPage,
  })),
);
const LiveSettingsPage = lazy(() =>
  import("../../pages/teacher/LiveSettingsPage").then((m) => ({ default: m.LiveSettingsPage })),
);
const WorkingSectionPlaceholder = lazy(() =>
  import("../../pages/teacher/WorkingSectionPlaceholder").then((m) => ({
    default: m.WorkingSectionPlaceholder,
  })),
);

const screens: Record<string, () => ReactNode> = {
  [teacherRoutes.tests]: () => <LiveTestsPage />,
  [teacherRoutes.works]: () => <LiveWorksPage />,
  [teacherRoutes.settings]: () => <LiveSettingsPage />,
  [teacherRoutes.overview]: () => <LiveOverviewPage />,
  [teacherRoutes.schedule]: () => <LiveSchedulePage />,
  [teacherRoutes.students]: () => <LiveStudentsPage />,
  [teacherRoutes.groups]: () => <LiveGroupsPage />,
  [teacherRoutes.tasksCreate]: () => <LiveAssignmentsPage tab="create" />,
  [teacherRoutes.tasksBank]: () => <LiveAssignmentsPage tab="bank" />,
  [teacherRoutes.tasksMine]: () => <LiveAssignmentsPage tab="mine" />,
  [teacherRoutes.review]: () => <WorkingSectionPlaceholder section="review" />,
  [teacherRoutes.finance]: () => <WorkingSectionPlaceholder section="finance" />,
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
