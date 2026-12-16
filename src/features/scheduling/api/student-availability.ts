import { api, readResponse } from "../../../shared/api/client";

export const studentAvailability = {
  hours: (cardId: string, from: string, to: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/students/cards/{card_id}/availability", {
        signal,
        params: { path: { card_id: cardId }, query: { from, to } },
      }),
    ),
  matches: (cardId: string, from: string, to: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/students/cards/{card_id}/availability/matches", {
        signal,
        params: { path: { card_id: cardId }, query: { from, to } },
      }),
    ),
};
