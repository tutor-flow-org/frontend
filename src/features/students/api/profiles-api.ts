import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";
export type ProfileInput = {
  price: { amount: string; currency: "RUB" };
  subject: string | null;
  level: string | null;
  goal: string | null;
  duration: string | null;
  description: string | null;
};
export type LearningProfile = ProfileInput & { id: string; card_id: string };
export function profilePrice(raw: string): ProfileInput["price"] | null {
  const amount = raw.trim().replace(",", ".");
  return /^\d{1,10}(?:\.\d{1,2})?$/.test(amount) ? { amount, currency: "RUB" } : null;
}
function toProfile(view: Schema<"ProfileView">): LearningProfile {
  return {
    id: view.id,
    card_id: view.card_id,
    price: { amount: view.price.amount, currency: view.price.currency ?? "RUB" },
    subject: view.subject ?? null,
    level: view.level ?? null,
    goal: view.goal ?? null,
    duration: view.duration ?? null,
    description: view.description ?? null,
  };
}
export const profilesApi = {
  list: async (id: string, signal?: AbortSignal) =>
    (
      await allPages(
        (page) =>
          readResponse(
            api.GET("/api/v1/students/cards/{card_id}/profiles", {
              signal,
              params: { path: { card_id: id }, query: page },
            }),
          ),
        signal,
      )
    ).map(toProfile),
  create: async (id: string, input: ProfileInput) =>
    toProfile(
      await readResponse(
        api.POST("/api/v1/students/cards/{card_id}/profiles", {
          params: { path: { card_id: id } },
          body: input,
        }),
      ),
    ),
  update: async (id: string, profileId: string, input: ProfileInput) =>
    toProfile(
      await readResponse(
        api.PUT("/api/v1/students/cards/{card_id}/profiles/{profile_id}", {
          params: { path: { card_id: id, profile_id: profileId } },
          body: input,
        }),
      ),
    ),
  remove: (id: string, profileId: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}/profiles/{profile_id}", {
        params: { path: { card_id: id, profile_id: profileId } },
      }),
    ),
  removeCard: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}", { params: { path: { card_id: id } } }),
    ),
};
