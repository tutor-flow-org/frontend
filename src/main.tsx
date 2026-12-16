import { IconContext } from "@phosphor-icons/react";
import { lazy, Suspense, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { legalDocOf } from "./app/legal";
import { bindRouter, usePathname } from "./app/router";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { parentRoutes, routes, teacherRoutes, studentRoutes } from "./config/routes";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./shared/api/query";
import "./styles/fonts";
// Стили уведомлений файлом из сборки: свой <style> sonner вставить не может — его режет CSP.
import "sonner/dist/styles.css";
import "./styles/global.css";
import "./styles/tailwind.css";

import { isCabinetPath, learnerPageOf } from "./app/route-paths";
import { RouteLoading } from "./app/route-loading";

const App = lazy(() => import("./app/app").then((m) => ({ default: m.App })));
const LegalPage = lazy(() => import("./app/legal-page").then((m) => ({ default: m.LegalPage })));
const CabinetApp =
  import.meta.env.VITE_DEMO === "1" &&
  !(import.meta.env.DEV && import.meta.env.VITE_API_PREVIEW === "1")
    ? lazy(() => import("./demo/demo-cabinet-app").then((m) => ({ default: m.DemoCabinetApp })))
    : lazy(() => import("./app/cabinet/cabinet-app").then((m) => ({ default: m.CabinetApp })));
const LearnerApp = lazy(() =>
  import("./app/learner/learner-app").then((m) => ({ default: m.LearnerApp })),
);

const PreviewTools =
  import.meta.env.DEV && import.meta.env.VITE_API_PREVIEW === "1"
    ? lazy(() => import("./preview/preview-tools"))
    : null;

function Root() {
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  // Рабочая сборка: приглашения и кабинеты ученика и родителя по API; в демо /student — тестовый кабинет.
  const learnerPage =
    import.meta.env.VITE_DEMO === "1" &&
    !(import.meta.env.DEV && import.meta.env.VITE_API_PREVIEW === "1")
      ? null
      : learnerPageOf(pathname);
  if (learnerPage) return <LearnerApp pathname={pathname} page={learnerPage} />;
  if (isCabinetPath(pathname)) return <CabinetApp pathname={pathname} />;
  const legalDoc = legalDocOf(pathname);
  return legalDoc ? <LegalPage doc={legalDoc} /> : <App />;
}

const root = document.getElementById("root");
if (!root) throw new Error("В index.html нет элемента #root");

function Layout() {
  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <Suspense fallback={<RouteLoading />}>
        <Outlet />
      </Suspense>
      {PreviewTools && (
        <Suspense fallback={null}>
          <PreviewTools />
        </Suspense>
      )}
    </IconContext.Provider>
  );
}

const paths = [
  ...new Set([
    ...Object.values(routes),
    ...Object.values(teacherRoutes),
    ...Object.values(studentRoutes),
    ...Object.values(parentRoutes),
  ]),
];
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      ...paths.map((path) => ({ path, element: <Root /> })),
      { path: "/student/*", element: <Root /> },
      { path: "*", element: <Root /> },
    ],
  },
]);
bindRouter(router);

const application = (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
);
const mount = () => createRoot(root).render(application);
if (import.meta.env.DEV && import.meta.env.VITE_API_PREVIEW === "1") {
  // Получить cookie до параллельных запросов профиля, ролей и страницы.
  void fetch("/__cabinet_preview__/session").then(mount, mount);
} else {
  mount();
}
