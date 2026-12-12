import { api, readResponse } from "../../../shared/api/client";
import type { Schema } from "../../../shared/api/schema";

export type ChildCredentials = Schema<"ChildCredentialsView">;
export type ChildManagement = Schema<"ChildManagementView">;
export type TransferTarget = Schema<"TransferTargetView">;
export const childAccountsApi = {
  list: (signal?: AbortSignal) => readResponse(api.GET("/api/v1/me/child-accounts", { signal })),
  status: (cardId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/me/students/{card_id}/child-account", {
        signal,
        params: { path: { card_id: cardId } },
      }),
    ),
  create: (cardId: string) =>
    readResponse(
      api.POST("/api/v1/me/students/{card_id}/child-account", {
        params: { path: { card_id: cardId } },
      }),
    ),
  reset: (childId: string) =>
    readResponse(
      api.POST("/api/v1/me/child-accounts/{child_id}/password/reset", {
        params: { path: { child_id: childId } },
      }),
    ),
  release: (childId: string) =>
    readResponse(
      api.DELETE("/api/v1/me/child-accounts/{child_id}/management", {
        params: { path: { child_id: childId } },
      }),
    ),
  cancelTransfer: (childId: string) =>
    readResponse(
      api.DELETE("/api/v1/me/child-accounts/{child_id}/transfer", {
        params: { path: { child_id: childId } },
      }),
    ),
  offer: (cardId: string, targetId: string) =>
    readResponse(
      api.POST("/api/v1/me/students/{card_id}/child-account/transfer", {
        params: { path: { card_id: cardId } },
        body: { target_id: targetId },
      }),
    ),
  accept: (cardId: string) =>
    readResponse(
      api.POST("/api/v1/me/students/{card_id}/child-account/transfer/accept", {
        params: { path: { card_id: cardId } },
      }),
    ),
  changePassword: (password: string) =>
    readResponse(api.PUT("/api/v1/me/child-account/password", { body: { password } })),
};
