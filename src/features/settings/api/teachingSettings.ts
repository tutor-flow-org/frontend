import type { Schema } from "../../../shared/api/schema";
import { request } from "../../../shared/api/client";

export type TeachingSettings = Schema<"PreferencesView">;

export const teachingSettingsApi = {
  get: () => request<TeachingSettings>("/me/teaching-settings"),
  update: (input: Partial<TeachingSettings>) =>
    request<TeachingSettings>("/me/teaching-settings", "PATCH", input),
};
