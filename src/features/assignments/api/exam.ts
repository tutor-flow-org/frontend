import { api, readResponse } from "@/shared/api/client";
import type { Schema } from "@/shared/api/schema";

export type ExamQuestion = Schema<"ExamQuestion">;
export function getExamPage(number: number, page: number, signal: AbortSignal) {
  return readResponse(
    api.GET("/api/v1/assignment-exams/russian", { params: { query: { number, page } }, signal }),
  );
}
