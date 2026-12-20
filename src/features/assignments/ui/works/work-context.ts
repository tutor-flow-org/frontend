import { teacherRoutes } from "../../../../config/routes";
import type { Schema } from "../../../../shared/api/schema";

export type WorkContext = {
  lessonId?: string;
  materialId?: string;
  cardId?: string;
  groupId?: string;
  testId?: string;
  testVersion?: string;
  recipients?: Schema<"LessonRecipientView">[];
};

export function workContextHref(context: Omit<WorkContext, "recipients">) {
  const search = new URLSearchParams();
  if (context.materialId) search.set("material", context.materialId);
  if (context.lessonId) search.set("lesson", context.lessonId);
  if (context.cardId) search.set("card", context.cardId);
  if (context.groupId) search.set("group", context.groupId);
  if (context.testId) search.set("test", context.testId);
  if (context.testVersion) search.set("version", context.testVersion);
  return `${teacherRoutes.works}${search.size ? `?${search}` : ""}`;
}
