import type { Schema } from "../../../shared/api/schema";
import { request, requestAll, requestBlob } from "../../../shared/api/client";
import type { MaterialFile } from "./assignments";

export type WorkSource = { assignment_id: string } | { test_id: string };
export type WorkInput = {
  items: WorkSource[];
  card_ids: string[];
  group_ids: string[];
  title: string | null;
  opens_at: string | null;
  due_at: string | null;
  allow_late: boolean;
};
export type WorkSummary = Omit<Schema<"TeacherWorkSummary">, "batch_id">;
export type TeacherWork = Schema<"TeacherWorkSummary">;
export type StudentWork = Schema<"StudentWorkSummary">;
export type QuestionPreview = Schema<"QuestionPreview">;
export type TestPreview = Schema<"TestPreview">;
export type BankTest = Schema<"TestPreview"> & Pick<Schema<"TestView">, "ready">;
export type WorkItem = {
  id: string;
  started_at: string | null;
  material: {
    title: string;
    description: string | null;
    text: string;
    links: string[];
    file_ids: string[];
  } | null;
  test: TestPreview | null;
};
export type WorkDetail = TeacherWork & {
  archived: boolean;
  items: WorkItem[];
  files: MaterialFile[];
};
export type StudentWorkDetail = StudentWork & { items: WorkItem[] | null; files: MaterialFile[] };
export type GroupChoice = Pick<Schema<"GroupView">, "id" | "name" | "archived">;
export type ChangeResult = Schema<"WorkChangeView">;
export type CancelResult = Schema<"WorkCancelView">;

const id = encodeURIComponent;
const work = (workId: string) => `/works/${id(workId)}`;
const batch = (batchId: string) => `/work-batches/${id(batchId)}`;
const student = (cardId: string) => `/me/teachers/${id(cardId)}/works`;
export const worksApi = {
  list: (filters: { card_id?: string; batch_id?: string } = {}) =>
    requestAll<TeacherWork>("/works", filters),
  detail: (workId: string) => request<WorkDetail>(work(workId)),
  create: (input: WorkInput) =>
    request<{ batch_id: string; works: TeacherWork[]; item_ids: string[] }>(
      "/works",
      "POST",
      input,
    ),
  deadline: (batchId: string, cardIds: string[], dueAt: string | null, allowLate: boolean) =>
    request<ChangeResult>(`${batch(batchId)}/deadline`, "PATCH", {
      card_ids: cardIds,
      due_at: dueAt,
      allow_late: allowLate,
    }),
  correct: (batchId: string, itemId: string, cardIds: string[], source: WorkSource) =>
    request<ChangeResult>(`${batch(batchId)}/items/${id(itemId)}`, "PATCH", {
      card_ids: cardIds,
      source,
    }),
  cancel: (batchId: string, cardIds: string[]) =>
    request<CancelResult>(`${batch(batchId)}/cancel`, "POST", { card_ids: cardIds }),
  groups: () => requestAll<GroupChoice>("/groups"),
  tests: () => requestAll<BankTest>("/assignment-tests"),
  studentList: (cardId: string) => requestAll<StudentWork>(student(cardId)),
  studentDetail: (cardId: string, workId: string) =>
    request<StudentWorkDetail>(`${student(cardId)}/${id(workId)}`),
  file: (workId: string, itemId: string, fileId: string, cardId?: string) =>
    requestBlob(
      `${cardId ? `${student(cardId)}/${id(workId)}` : work(workId)}/items/${id(itemId)}/files/${id(fileId)}`,
    ),
};
