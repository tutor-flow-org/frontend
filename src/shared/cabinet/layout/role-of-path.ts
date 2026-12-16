import { routes } from "../../../config/routes";
import type { Role } from "../content/cabinet.ru";
import { isCabinetActive } from "../navigation";

export function roleOfPath(pathname: string): Role {
  return isCabinetActive(pathname, routes.parentCabinet) ||
    isCabinetActive(pathname, routes.studentCabinet)
    ? "student"
    : "teacher";
}
