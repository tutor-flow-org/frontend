import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { teacherRoutes, studentRoutes } from "../config/routes";
import { CabinetShell } from "../shared/cabinet/layout/CabinetShell";
import { CabinetSurface } from "../shared/cabinet/CabinetSurface";
import { RouteLoading } from "../app/RouteLoading";
import { routes } from "../config/routes";
import { SessionContext } from "../shared/cabinet/session/SessionContext";
import { studentPerson, teacherPerson } from "./fixtures/people";
import { roleOfPath } from "../shared/cabinet/layout/roleOfPath";
import { useLibrary } from "./tasks/library";
import { PrintHost } from "./workshop/PrintSheet";
import { SchedulePeopleContext } from "../features/schedule/ui/schedulePeople";
import { demoPeople } from "./schedule/demoPeople";
const ExamPage = lazy(() => import("./pages/ExamPage").then((m) => ({ default: m.ExamPage })));
const FinancePage = lazy(() =>
  import("./finance/FinancePage").then((m) => ({ default: m.FinancePage })),
);
const HomeworkPage = lazy(() =>
  import("./pages/HomeworkPage").then((m) => ({ default: m.HomeworkPage })),
);
const MaterialsPage = lazy(() =>
  import("./pages/MaterialsPage").then((m) => ({ default: m.MaterialsPage })),
);
const OverviewPage = lazy(() =>
  import("./overview/OverviewPage").then((m) => ({ default: m.OverviewPage })),
);
const ProgressPage = lazy(() =>
  import("./pages/ProgressPage").then((m) => ({ default: m.ProgressPage })),
);
const ReviewPage = lazy(() =>
  import("./pages/ReviewPage").then((m) => ({ default: m.ReviewPage })),
);
const SchedulePage = lazy(() =>
  import("./schedule/SchedulePage").then((m) => ({ default: m.SchedulePage })),
);
const StudentHomePage = lazy(() =>
  import("./pages/StudentHomePage").then((m) => ({ default: m.StudentHomePage })),
);
const StudentsPage = lazy(() =>
  import("./students/StudentsPage").then((m) => ({ default: m.StudentsPage })),
);
const TasksPage = lazy(() => import("./pages/TasksPage").then((m) => ({ default: m.TasksPage })));
const TrainerPage = lazy(() =>
  import("./pages/TrainerPage").then((m) => ({ default: m.TrainerPage })),
);
const LiveSettingsPage = lazy(() =>
  import("../pages/teacher/LiveSettingsPage").then((m) => ({ default: m.LiveSettingsPage })),
);

const screens: Record<string, () => ReactNode> = {
  [teacherRoutes.tests]: () => <TasksPage tab="mine" />,
  [teacherRoutes.works]: () => <TasksPage tab="mine" />,
  [teacherRoutes.settings]: () => <LiveSettingsPage />,
  [teacherRoutes.overview]: () => <OverviewPage />,
  [teacherRoutes.schedule]: () => <SchedulePage />,
  [teacherRoutes.students]: () => <StudentsPage />,
  [teacherRoutes.groups]: () => <StudentsPage />,
  [teacherRoutes.tasksCreate]: () => <TasksPage tab="create" />,
  [teacherRoutes.tasksBank]: () => <TasksPage tab="bank" />,
  [teacherRoutes.tasksMine]: () => <TasksPage tab="mine" />,
  [teacherRoutes.review]: () => <ReviewPage />,
  [teacherRoutes.finance]: () => <FinancePage />,
  [studentRoutes.home]: () => <StudentHomePage />,
  [studentRoutes.tasks]: () => <HomeworkPage />,
  [studentRoutes.materials]: () => <MaterialsPage />,
  [studentRoutes.trainer]: () => <TrainerPage />,
  [studentRoutes.exam]: () => <ExamPage />,
  [studentRoutes.progress]: () => <ProgressPage />,
};

export function DemoCabinetApp({ pathname }: { pathname: string }) {
  useEffect(() => {
    const previous = document.title;
    document.title = "TutorFlow — кабинет";
    return () => {
      document.title = previous;
    };
  }, []);

  const waiting = useLibrary().assignments.filter((a) => a.status === "wait").length;
  const screen = screens[pathname];
  return (
    <CabinetSurface>
      <SessionContext.Provider
        value={{
          demo: true,
          displayName: teacherPerson.name,
          timezone: "Asia/Novosibirsk",
          cabinets: { teacherEnabled: true, studentAvailable: true, parentAvailable: false },
          logout: () => window.location.assign(routes.home),
          demoPerson: roleOfPath(pathname) === "teacher" ? teacherPerson : studentPerson,
        }}
      >
        <SchedulePeopleContext.Provider value={demoPeople}>
          <CabinetShell pathname={pathname} waiting={waiting} afterContent={<PrintHost />}>
            <Suspense fallback={<RouteLoading />}>{screen?.()}</Suspense>
          </CabinetShell>
        </SchedulePeopleContext.Provider>
      </SessionContext.Provider>
    </CabinetSurface>
  );
}
