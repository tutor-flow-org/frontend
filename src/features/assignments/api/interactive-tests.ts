import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";
import { assignmentBlob } from "./attachment-blob";

export type AnswerType = Schema<"AnswerType">;
export type QuestionSpec = Omit<Schema<"QuestionView">, "id" | "ready">;
export type QuestionPreview = Schema<"QuestionPreview">;
export type QuestionView = Schema<"QuestionView">;
export type BankMetadata = Partial<Schema<"BankMetadata">>;
export type BankQuestion = Schema<"BankQuestionView">;
export type TestItemInput =
  | { item_id?: string; question: QuestionSpec; points?: number }
  | { item_id?: string; question_id: string; points?: number }
  | { item_id: string; points?: number };
export type TestInput = {
  title: string | null;
  items: TestItemInput[];
  time_limit_seconds: number | null;
  shuffle: boolean;
};
export type TestPreview = Schema<"TestPreview">;
export type InteractiveTest = Schema<"TestView">;

export const interactiveTestsApi = {
  list: (query = "", signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/assignment-tests", {
            signal,
            params: { query: { ...page, ...{ q: query.trim() || undefined } } },
          }),
        ),
      signal,
    ),
  get: (id: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/assignment-tests/{test_id}", { signal, params: { path: { test_id: id } } }),
    ),
  create: (input: TestInput) => readResponse(api.POST("/api/v1/assignment-tests", { body: input })),
  update: (id: string, input: TestInput) =>
    readResponse(
      api.PUT("/api/v1/assignment-tests/{test_id}", {
        params: { path: { test_id: id } },
        body: input,
      }),
    ),
  copy: (id: string) =>
    readResponse(
      api.POST("/api/v1/assignment-tests/{test_id}/copy", { params: { path: { test_id: id } } }),
    ),
  remove: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/assignment-tests/{test_id}", { params: { path: { test_id: id } } }),
    ),
  preview: (id: string, version?: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/assignment-tests/{test_id}/preview", {
        signal,
        params: { path: { test_id: id }, query: { test_version: version } },
      }),
    ),
  saveItemToBank: (id: string, itemId: string, metadata: BankMetadata = {}) =>
    readResponse(
      api.POST("/api/v1/assignment-tests/{test_id}/items/{item_id}/bank", {
        params: { path: { test_id: id, item_id: itemId } },
        body: metadata,
      }),
    ),
  listQuestions: (query = "", signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/assignment-questions", {
            signal,
            params: { query: { ...page, ...{ q: query.trim() || undefined } } },
          }),
        ),
      signal,
    ),
  createQuestion: (input: QuestionSpec & BankMetadata) =>
    readResponse(api.POST("/api/v1/assignment-questions", { body: input })),
  updateQuestion: (id: string, input: QuestionSpec & BankMetadata) =>
    readResponse(
      api.PUT("/api/v1/assignment-questions/{question_id}", {
        params: { path: { question_id: id } },
        body: input,
      }),
    ),
  copyQuestion: (id: string) =>
    readResponse(
      api.POST("/api/v1/assignment-questions/{question_id}/copy", {
        params: { path: { question_id: id } },
      }),
    ),
  removeQuestion: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/assignment-questions/{question_id}", {
        params: { path: { question_id: id } },
      }),
    ),
  downloadFile: (testId: string, fileId: string, signal?: AbortSignal) =>
    assignmentBlob(
      api.GET("/api/v1/assignment-tests/{test_id}/files/{file_id}", {
        params: { path: { test_id: testId, file_id: fileId } },
        signal,
        parseAs: "blob",
        headers: { Accept: "application/octet-stream, application/problem+json" },
      }),
    ),
  downloadQuestionFile: (questionId: string, fileId: string) =>
    readResponse(
      api.GET("/api/v1/assignment-questions/{question_id}/files/{file_id}", {
        params: { path: { question_id: questionId, file_id: fileId } },
        parseAs: "blob",
        headers: { Accept: "application/octet-stream, application/problem+json" },
      }),
    ),
};
