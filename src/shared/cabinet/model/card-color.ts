import type { StudentColor } from "./types";
import { pickColor } from "../../../features/students/model/new-student";

/** Цвет аватара стабилен для карточки: зависит от ID, а не от места в списке. */
export function cardColor(id: string): StudentColor {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return pickColor(hash);
}
