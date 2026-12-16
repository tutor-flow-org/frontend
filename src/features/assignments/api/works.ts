import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";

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
export type WorkItem = Schema<"TeacherItemView"> | Schema<"StudentItemView">;
export type WorkDetail = Schema<"TeacherWorkDetail">;
export type StudentWorkDetail = Schema<"StudentWorkDetail">;
export type StudentItem = Schema<"StudentItemView">;
export type TestAttempt = Schema<"TestAttemptView">;
export type TestAnswer = string | number[];
export type TestAttemptTarget = { card_id: string; work_id: string; item_id: string };
export type GroupChoice = Pick<Schema<"GroupView">, "id" | "name" | "archived">;
export type ChangeResult = Schema<"WorkChangeView">;
export type CancelResult = Schema<"WorkCancelView">;

export const worksApi = {
  list: (filters: { card_id?: string; batch_id?: string } = {}, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/works", { signal, params: { query: { ...page, ...filters } } }),
        ),
      signal,
    ),
  detail: (workId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/works/{work_id}", { signal, params: { path: { work_id: workId } } }),
    ),
  create: (input: WorkInput) => readResponse(api.POST("/api/v1/works", { body: input })),
  deadline: (batchId: string, cardIds: string[], dueAt: string | null, allowLate: boolean) =>
    readResponse(
      api.PATCH("/api/v1/work-batches/{batch_id}/deadline", {
        params: { path: { batch_id: batchId } },
        body: {
          card_ids: cardIds,
          due_at: dueAt,
          allow_late: allowLate,
        },
      }),
    ),
  correct: (batchId: string, itemId: string, cardIds: string[], source: WorkSource) =>
    readResponse(
      api.PATCH("/api/v1/work-batches/{batch_id}/items/{item_id}", {
        params: { path: { batch_id: batchId, item_id: itemId } },
        body: {
          card_ids: cardIds,
          source,
        },
      }),
    ),
  cancel: (batchId: string, cardIds: string[]) =>
    readResponse(
      api.POST("/api/v1/work-batches/{batch_id}/cancel", {
        params: { path: { batch_id: batchId } },
        body: { card_ids: cardIds },
      }),
    ),
  groups: (signal?: AbortSignal) =>
    allPages(
      (page) => readResponse(api.GET("/api/v1/groups", { signal, params: { query: page } })),
      signal,
    ),
  tests: (signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(api.GET("/api/v1/assignment-tests", { signal, params: { query: page } })),
      signal,
    ),
  startTest: (path: TestAttemptTarget) =>
    readResponse(
      api.POST("/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/test-attempt", {
        params: { path },
      }),
    ),
  saveTestAnswer: (
    path: TestAttemptTarget,
    questionId: string,
    answer: TestAnswer | null,
    revision: number,
  ) =>
    readResponse(
      api.PUT(
        "/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/test-attempt/answers/{question_id}",
        {
          params: { path: { ...path, question_id: questionId } },
          body: { answer, revision },
        },
      ),
    ),
  submitTest: (path: TestAttemptTarget, revision: number) =>
    readResponse(
      api.POST(
        "/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/test-attempt/submit",
        {
          params: { path },
          body: { revision },
        },
      ),
    ),
  studentList: (cardId: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/me/teachers/{card_id}/works", {
            signal,
            params: { path: { card_id: cardId }, query: page },
          }),
        ),
      signal,
    ),
  studentDetail: (cardId: string, workId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/me/teachers/{card_id}/works/{work_id}", {
        signal,
        params: { path: { card_id: cardId, work_id: workId } },
      }),
    ),
  file: (workId: string, itemId: string, fileId: string, cardId?: string) =>
    cardId
      ? readResponse(
          api.GET("/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/files/{file_id}", {
            params: {
              path: { card_id: cardId, work_id: workId, item_id: itemId, file_id: fileId },
            },
            parseAs: "blob",
            headers: { Accept: "application/octet-stream, application/problem+json" },
          }),
        )
      : readResponse(
          api.GET("/api/v1/works/{work_id}/items/{item_id}/files/{file_id}", {
            params: { path: { work_id: workId, item_id: itemId, file_id: fileId } },
            parseAs: "blob",
            headers: { Accept: "application/octet-stream, application/problem+json" },
          }),
        ),
};
