import type { Schema } from "../../../shared/api/schema";
import { ApiError, api, describeError, readResponse, allPages } from "../../../shared/api/client";
import { assignmentBlob } from "./attachment-blob";

export type WorkSource =
  { assignment_id: string } | { test_id: string; test_version?: string; paper?: boolean };
export type WorkInput = {
  items: WorkSource[];
  subject?: string;
  library_only?: boolean;
  card_ids: string[];
  group_ids: string[];
  title: string | null;
  opens_at: string | null;
  due_at: string | null;
  allow_late: boolean;
  lesson_id?: string;
  include_lesson_participants?: boolean;
  exclude_card_ids?: string[];
};
export type WorkSummary = Omit<Schema<"TeacherWorkSummary">, "batch_id">;
export type TeacherWork = Schema<"TeacherWorkSummary">;
export type StudentWork = Schema<"StudentWorkSummary">;
export type QuestionPreview = Schema<"QuestionPreview">;
export type TestPreview = Schema<"TestPreview">;
export type BankTest = Schema<"TestPreview"> &
  Pick<Schema<"TestView">, "ready" | "content_version">;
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
export type TeacherWorkItem = Schema<"TeacherItemView">;
export type TestReviewInput = Schema<"TestReviewInput">;

export function describeWorkError(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "assignment_test_version_conflict":
        return "Тест изменился. Откройте его в конструкторе и выберите сохранённую версию заново.";
      case "work_review_incomplete":
        return "Поставьте баллы за все ответы, требующие ручной проверки.";
      case "work_not_submitted":
        return "Ученик ещё не сдал этот тест.";
      case "work_not_open":
        return "Выполнение сейчас недоступно. Проверьте время открытия и срок сдачи.";
      case "work_conflict":
        return "Данные изменились. Загрузите сохранённую версию и проверьте свои изменения.";
    }
  }
  return describeError(error);
}

export const worksApi = {
  lessonRecipients: (lessonId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/lessons/{lesson_id}/assignment-recipients", {
        signal,
        params: { path: { lesson_id: lessonId } },
      }),
    ),
  saveToBank: (workId: string, itemId: string) =>
    readResponse(
      api.POST("/api/v1/works/{work_id}/items/{item_id}/save-to-bank", {
        params: { path: { work_id: workId, item_id: itemId } },
      }),
    ),
  list: (
    filters: { card_id?: string; batch_id?: string; lesson_id?: string } = {},
    signal?: AbortSignal,
  ) =>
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
  allReviews: (signal: AbortSignal) =>
    allPages<Schema<"ReviewQueueWork">>(
      (page) =>
        readResponse(
          api.GET("/api/v1/work-reviews", {
            signal,
            params: { query: { ...page, pending: false } },
          }),
        ),
      signal,
    ),
  reviewQueue: (pending: boolean, afterId: string | null, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/work-reviews", {
        signal,
        params: { query: { pending, limit: 30, after_id: afterId ?? undefined } },
      }),
    ),
  saveReview: (workId: string, itemId: string, body: TestReviewInput) =>
    readResponse(
      api.PUT("/api/v1/works/{work_id}/items/{item_id}/review", {
        params: { path: { work_id: workId, item_id: itemId } },
        body,
      }),
    ),
  adultResults: (cardId: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/me/students/{card_id}/work-results", {
            signal,
            params: { path: { card_id: cardId }, query: page },
          }),
        ),
      signal,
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
  markMaterial: (
    cardId: string,
    workId: string,
    itemId: string,
    body: Schema<"MaterialMarkInput">,
  ) =>
    readResponse(
      api.PUT("/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/library", {
        params: { path: { card_id: cardId, work_id: workId, item_id: itemId } },
        body,
      }),
    ),
  studentDetail: (cardId: string, workId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/me/teachers/{card_id}/works/{work_id}", {
        signal,
        params: { path: { card_id: cardId, work_id: workId } },
      }),
    ),
  file: (workId: string, itemId: string, fileId: string, cardId?: string, signal?: AbortSignal) =>
    cardId
      ? assignmentBlob(
          api.GET("/api/v1/me/teachers/{card_id}/works/{work_id}/items/{item_id}/files/{file_id}", {
            signal,
            params: {
              path: { card_id: cardId, work_id: workId, item_id: itemId, file_id: fileId },
            },
            parseAs: "blob",
            headers: { Accept: "application/octet-stream, application/problem+json" },
          }),
        )
      : assignmentBlob(
          api.GET("/api/v1/works/{work_id}/items/{item_id}/files/{file_id}", {
            signal,
            params: { path: { work_id: workId, item_id: itemId, file_id: fileId } },
            parseAs: "blob",
            headers: { Accept: "application/octet-stream, application/problem+json" },
          }),
        ),
};
