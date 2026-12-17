import { api, readResponse, ApiError, describeError } from "../../../shared/api/client";
import type { Schema } from "../../../shared/api/schema";

export type Suggestion = Schema<"Suggestion">;

export function agentError(reason: unknown) {
  return reason instanceof ApiError && reason.code === "study_agent_unavailable"
    ? "Агент пока не подключён. Можно продолжить вручную."
    : describeError(reason);
}
export const studyApi = {
  prepare: (body: Schema<"PreparationInput">) =>
    readResponse(api.POST("/api/v1/assignment-agent/prepare", { body })),
  submit: (body: Schema<"PaperInput">) =>
    readResponse(api.POST("/api/v1/paper-submissions", { body })),
  pages: (work_id: string, item_id: string, signal: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/works/{work_id}/items/{item_id}/pages", {
        params: { path: { work_id, item_id } },
        signal,
      }),
    ),
  suggestions: (work_id: string, item_id: string) =>
    readResponse(
      api.POST("/api/v1/works/{work_id}/items/{item_id}/suggestions", {
        params: { path: { work_id, item_id } },
      }),
    ),
};
