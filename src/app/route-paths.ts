import { parentRoutes, routes, teacherRoutes, studentRoutes } from "../config/routes";

const cabinetPaths = new Set<string>([
  ...Object.values(teacherRoutes),
  ...Object.values(studentRoutes),
]);
export const isCabinetPath = (pathname: string) => cabinetPaths.has(pathname);

export type LearnerPage = "invite" | "parentInvite" | "student" | "parent";

/** Страницы рабочей сборки для ученика и родителя; в демо их нет — там кабинет ученика на тестовых данных. */
export function learnerPageOf(pathname: string): LearnerPage | null {
  if (pathname === routes.invite) return "invite";
  if (pathname === routes.parentInvite) return "parentInvite";
  if (pathname === routes.studentCabinet || pathname.startsWith(`${routes.studentCabinet}/`))
    return "student";
  if (
    pathname === routes.parentCabinet ||
    pathname === parentRoutes.schedule ||
    pathname === parentRoutes.notifications
  )
    return "parent";
  return null;
}
