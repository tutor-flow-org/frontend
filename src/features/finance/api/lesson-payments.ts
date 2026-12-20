import { allPages, api, readResponse } from "../../../shared/api/client";
import type { Schema } from "../../../shared/api/schema";

export type LessonPayment = Schema<"LessonPaymentView">;
export type LessonReceivable = Schema<"LessonReceivableView">;
export type ReceivableCursor = Schema<"ReceivableCursor">;

type PaymentPath = { lesson_id: string; card_id: string; payment_id: string };

export const lessonPayments = {
  months: (signal: AbortSignal) =>
    readResponse(api.GET("/api/v1/lesson-payment-months", { signal })),
  outstanding: (after: ReceivableCursor | null, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/lesson-receivables", {
        signal,
        params: {
          query: {
            limit: 30,
            after_start: after?.starts_at,
            after_lesson_id: after?.lesson_id,
            after_card_id: after?.card_id,
          },
        },
      }),
    ),
  outstandingCount: (signal?: AbortSignal) =>
    readResponse(api.GET("/api/v1/lesson-receivables/count", { signal })),
  history: (from: string, to: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lesson-payment-history", {
            signal,
            params: { query: { from, to, ...page } },
          }),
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
  lessonBalances: (lessonId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/lessons/{lesson_id}/balances", {
        signal,
        params: { path: { lesson_id: lessonId } },
      }),
    ),
  save: (path: PaymentPath, body: Schema<"PaymentEntryInput">) =>
    readResponse(
      api.PUT("/api/v1/lessons/{lesson_id}/payments/{card_id}/entries/{payment_id}", {
        params: { path },
        body,
      }),
    ),
  remove: (path: PaymentPath, expectedRevision: number) =>
    readResponse(
      api.DELETE("/api/v1/lessons/{lesson_id}/payments/{card_id}/entries/{payment_id}", {
        params: { path, query: { expected_revision: expectedRevision } },
      }),
    ),
};

// Суммы по карточкам считаем только после чтения всех страниц задолженности.
export async function receivables(signal: AbortSignal) {
  const rows: LessonReceivable[] = [];
  let cursor: ReceivableCursor | null = null;
  do {
    signal.throwIfAborted();
    const page = await lessonPayments.outstanding(cursor, signal);
    rows.push(...page.items);
    cursor = page.next_after ?? null;
  } while (cursor);
  return rows;
}

export async function outstandingByCard(signal: AbortSignal) {
  const result = new Map<string, number>();
  for (const row of await receivables(signal))
    result.set(row.card_id, (result.get(row.card_id) ?? 0) + Math.round(Number(row.balance) * 100));
  return result;
}
