import { allPages, api, readResponse } from "../../../shared/api/client";
import type { Schema } from "../../../shared/api/schema";

export type LessonPayment = Schema<"LessonPaymentView">;

export const lessonPayments = {
  list: (from: string, to: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lesson-payments", { signal, params: { query: { from, to, ...page } } }),
        ),
      signal,
    ),
  forLesson: (lessonId: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lessons/{lesson_id}/payments", {
            signal,
            params: { path: { lesson_id: lessonId }, query: page },
          }),
        ),
      signal,
    ),
  save: (lessonId: string, cardId: string, amount: string) =>
    readResponse(
      api.PUT("/api/v1/lessons/{lesson_id}/payments/{card_id}", {
        params: { path: { lesson_id: lessonId, card_id: cardId } },
        body: { amount, currency: "RUB" },
      }),
    ),
  remove: (lessonId: string, cardId: string) =>
    readResponse(
      api.DELETE("/api/v1/lessons/{lesson_id}/payments/{card_id}", {
        params: { path: { lesson_id: lessonId, card_id: cardId } },
      }),
    ),
};
