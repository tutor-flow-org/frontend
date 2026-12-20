import { useSearch } from "../router";
import { useSessionNavigation } from "../../shared/cabinet/session/use-session-navigation";
import { CabinetSurface } from "../../shared/cabinet/cabinet-surface";
import { CabinetShell } from "../../shared/cabinet/layout/cabinet-shell";
import { SessionContext } from "../../shared/cabinet/session/session-context";
import { lazy, Suspense, useEffect } from "react";
import { parentRoutes, studentRoutes } from "../../config/routes";
import { LearnerFrame, Panel } from "../../features/learner/learner-frame";
import { learner } from "../../features/learner/learner.ru";
import { useAccount } from "../../features/identity/auth/use-account";
import { Button } from "../../shared/cabinet/ui/button";
import { NotificationsProvider } from "../../shared/cabinet/ui/notifications";

import type { LearnerPage } from "../route-paths";

import { RouteLoading } from "../route-loading";

const StudentCabinetPage = lazy(() =>
  import("../../pages/learner/student-cabinet-page").then((m) => ({
    default: m.StudentCabinetPage,
  })),
);
const MyCardsPage = lazy(() =>
  import("../../pages/learner/my-cards-page").then((m) => ({ default: m.MyCardsPage })),
);
const InvitePage = lazy(() =>
  import("../../pages/learner/invite-page").then((m) => ({ default: m.InvitePage })),
);
const ParentInvitePage = lazy(() =>
  import("../../pages/learner/invite-page").then((m) => ({ default: m.ParentInvitePage })),
);
const NotificationInbox = lazy(() =>
  import("../../features/notifications/notification-inbox").then((m) => ({
    default: m.NotificationInbox,
  })),
);

export function LearnerApp({ pathname, page }: { pathname: string; page: LearnerPage }) {
  const params = new URLSearchParams(useSearch());
  const studying =
    page === "student" &&
    ((pathname === studentRoutes.tasks &&
      ["4", "5", "17"].includes(params.get("practice") ?? "")) ||
      (pathname === studentRoutes.home &&
        params.get("view") === "work" &&
        !!params.get("card") &&
        !!params.get("work")));
  const { state, reload } = useAccount();
  const cabinetPage = page === "student" || page === "parent";

  const logout = useSessionNavigation(cabinetPage && state.kind === "anonymous");

  useEffect(() => {
    const previous = document.title;
    document.title = "TutorFlow";
    return () => {
      document.title = previous;
    };
  }, []);

  const account = state.kind === "ready" ? state.account : null;

  const content = () => {
    if (page === "invite") return <InvitePage account={state} reload={reload} />;
    if (page === "parentInvite") return <ParentInvitePage account={state} reload={reload} />;
    if (state.kind === "failed") {
      return (
        <Panel>
          <p className="m-0 text-base font-semibold" role="alert">
            {learner.failed}
          </p>
          <span>
            <Button onClick={() => void reload()}>{learner.retry}</Button>
          </span>
        </Panel>
      );
    }
    if (state.kind !== "ready") {
      return (
        <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
          {learner.loading}
        </p>
      );
    }
    if (
      !(page === "student"
        ? state.account.cabinets.studentAvailable
        : state.account.cabinets.parentAvailable)
    ) {
      return (
        <Panel>
          <p role="alert">{learner.cards.noRole}</p>
        </Panel>
      );
    }
    if (pathname === parentRoutes.notifications || pathname === studentRoutes.notifications)
      return <NotificationInbox cabinetRole={page === "parent" ? "adult" : "student"} />;
    if (page === "parent")
      return (
        <MyCardsPage
          cabinetRole="parent"
          timezone={state.account.profile.timezone}
          scheduleOnly={pathname === parentRoutes.schedule}
        />
      );
    return (
      <StudentCabinetPage
        pathname={pathname}
        displayName={state.account.profile.displayName}
        timezone={state.account.profile.timezone}
      />
    );
  };

  if (cabinetPage) {
    if (!account)
      return (
        <NotificationsProvider>
          <CabinetSurface>
            <div className="mx-auto max-w-3xl p-6">
              <Suspense fallback={<RouteLoading />}>{content()}</Suspense>
            </div>
          </CabinetSurface>
        </NotificationsProvider>
      );
    const screen = <Suspense fallback={<RouteLoading />}>{content()}</Suspense>;
    return (
      <SessionContext.Provider
        value={{
          demo: false,
          displayName: account.profile.displayName || (page === "parent" ? "Родитель" : "Ученик"),
          timezone: account.profile.timezone,
          cabinets: account.cabinets,
          logout: () => void logout(),
        }}
      >
        <CabinetSurface>
          {studying && account.cabinets.studentAvailable ? (
            <NotificationsProvider>
              <main>{screen}</main>
            </NotificationsProvider>
          ) : (
            <CabinetShell pathname={pathname}>{screen}</CabinetShell>
          )}
        </CabinetSurface>
      </SessionContext.Provider>
    );
  }

  return (
    <NotificationsProvider>
      <LearnerFrame account={account} pathname={pathname} onLogout={() => void logout()}>
        <Suspense fallback={<RouteLoading />}>{content()}</Suspense>
      </LearnerFrame>
    </NotificationsProvider>
  );
}
