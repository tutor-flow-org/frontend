import type { Schema } from "../../../../shared/api/schema";
import { api, readResponse } from "../../../../shared/api/client";

export type TeachingSettings = Schema<"PreferencesView">;

export const teachingSettingsApi = {
  get: (signal?: AbortSignal) => readResponse(api.GET("/api/v1/me/teaching-settings", { signal })),
  update: (input: Partial<TeachingSettings>) =>
    readResponse(api.PATCH("/api/v1/me/teaching-settings", { body: input })),
};
