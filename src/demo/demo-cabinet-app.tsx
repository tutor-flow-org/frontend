import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { teacherRoutes, studentRoutes } from "../config/routes";
import { CabinetShell } from "../shared/cabinet/layout/cabinet-shell";
import { CabinetSurface } from "../shared/cabinet/cabinet-surface";
import { RouteLoading } from "../app/route-loading";
import { routes } from "../config/routes";
import { SessionContext } from "../shared/cabinet/session/session-context";
import { studentPerson, teacherPerson } from "./fixtures/people";
import { roleOfPath } from "../shared/cabinet/layout/role-of-path";
import { useLibrary } from "./tasks/library";
import { PrintHost } from "./workshop/print-sheet";
import { SchedulePeopleContext } from "../features/scheduling/ui/schedule-people";
import { demoPeople } from "./schedule/demo-people";
const ExamPage = lazy(() => import("./pages/exam-page").then((m) => ({ default: m.ExamPage })));
const FinancePage = lazy(() =>
  import("./finance/finance-page").then((m) => ({ default: m.FinancePage })),
);
const HomeworkPage = lazy(() =>
  import("./pages/homework-page").then((m) => ({ default: m.HomeworkPage })),
);
const MaterialsPage = lazy(() =>
  import("./pages/materials-page").then((m) => ({ default: m.MaterialsPage })),
);
const OverviewPage = lazy(() =>
  import("./overview/overview-page").then((m) => ({ default: m.OverviewPage })),
);
const ProgressPage = lazy(() =>
  import("./pages/progress-page").then((m) => ({ default: m.ProgressPage })),
);
const ReviewPage = lazy(() =>
  import("./pages/review-page").then((m) => ({ default: m.ReviewPage })),
);
const SchedulePage = lazy(() =>
  import("./schedule/schedule-page").then((m) => ({ default: m.SchedulePage })),
);
const StudentHomePage = lazy(() =>
  import("./pages/student-home-page").then((m) => ({ default: m.StudentHomePage })),
);
const StudentsPage = lazy(() =>
  import("./students/students-page").then((m) => ({ default: m.StudentsPage })),
);
const TasksPage = lazy(() => import("./pages/tasks-page").then((m) => ({ default: m.TasksPage })));
const TrainerPage = lazy(() =>
  import("./pages/trainer-page").then((m) => ({ default: m.TrainerPage })),
);
const SettingsPage = lazy(() =>
  import("../pages/teacher/settings-page").then((m) => ({ default: m.SettingsPage })),
);

const screens: Record<string, () => ReactNode> = {
  [teacherRoutes.tests]: () => <TasksPage tab="mine" />,
  [teacherRoutes.works]: () => <TasksPage tab="mine" />,
  [teacherRoutes.settings]: () => <SettingsPage />,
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
