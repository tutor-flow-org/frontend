import type { Schema } from "../../../shared/api/schema";
import { ApiError, api, readResponse, allPages } from "../../../shared/api/client";

export type Frequency = Schema<"Frequency">;
export type WeeklySlot = Schema<"WeeklySlotInput">;
export type SeriesRule = Schema<"RuleView">;
export type RecurrenceInput = Schema<"RecurrenceInput">;
export type SeriesSegment = {
  id: string;
  effective_at: string;
  until_at: string | null;
  recurrence: SeriesRule;
  template: {
    title: string | null;
    subject: string | null;
    delivery_format: string | null;
    private_notes: string | null;
    group: { id: string; name: string } | null;
    confirmation: boolean;
    participants: { card_id: string; name: string }[];
  };
};
export type SeriesPause = Schema<"PauseView">;
export type SeriesImpact = Schema<"ImpactView">;
export type SeriesOperation = {
  id: string;
  teacher_id: string;
  created_at: string;
  version: number;
  deleted: boolean;
  segments: SeriesSegment[];
  pauses: SeriesPause[];
  impact: SeriesImpact;
  conflicts: { local_date: string; local_time: string; code: string }[];
};
export type SeriesChange = {
  expected_version: number;
  effective_at?: string;
  recurrence?: RecurrenceInput;
  refresh_group?: boolean;
};
export type PauseInput = { expected_version: number; starts_at: string; ends_at: string | null };
export type SeriesCommand =
  | { kind: "update"; input: SeriesChange }
  | { kind: "delete"; version: number }
  | { kind: "pause"; input: PauseInput };

export const seriesOperationsApi = {
  history: (id: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lesson-series/{series_id}/history", {
            signal,
            params: { path: { series_id: id }, query: page },
          }),
        ),
      signal,
    ),
  prepare: (id: string, startsAt: string, endsAt: string) =>
    readResponse(
      api.POST("/api/v1/lesson-series/{series_id}/prepare", {
        params: { path: { series_id: id } },
        body: { starts_at: startsAt, ends_at: endsAt },
      }),
    ),
  get: (id: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/lesson-series/{series_id}", { params: { path: { series_id: id } }, signal }),
    ),
  execute: (id: string, command: SeriesCommand, preview: boolean, allowConfirmed = false) => {
    const allow_confirmed = !preview && allowConfirmed;
    switch (command.kind) {
      case "update":
        return readResponse(
          api.PATCH("/api/v1/lesson-series/{series_id}", {
            params: { path: { series_id: id } },
            body: {
              ...command.input,
              overwrite_exceptions: false,
              preview,
              allow_confirmed,
            },
          }),
        );
      case "delete":
        return readResponse(
          api.DELETE("/api/v1/lesson-series/{series_id}", {
            params: {
              path: { series_id: id },
              query: { expected_version: command.version, preview, allow_confirmed },
            },
          }),
        );
      case "pause":
        return readResponse(
          api.POST("/api/v1/lesson-series/{series_id}/pauses", {
            params: { path: { series_id: id } },
            body: {
              ...command.input,
              preview,
              allow_confirmed,
            },
          }),
        );
    }
  },
  resume: (id: string, pauseId: string, version: number) =>
    readResponse(
      api.POST("/api/v1/lesson-series/{series_id}/pauses/{pause_id}/resume", {
        params: { path: { series_id: id, pause_id: pauseId } },
        body: {
          expected_version: version,
        },
      }),
    ),
};

export function recurrencePolicies(rule: {
  ambiguous_time: string | null;
  nonexistent_time: string | null;
}): { ambiguous_time: "earlier" | "later" | null; nonexistent_time: "skip" | null } {
  const { ambiguous_time, nonexistent_time } = rule;
  if (ambiguous_time !== null && ambiguous_time !== "earlier" && ambiguous_time !== "later")
    throw new ApiError(422, "invalid_recurrence_policy");
  if (nonexistent_time !== null && nonexistent_time !== "skip")
    throw new ApiError(422, "invalid_recurrence_policy");
  return { ambiguous_time, nonexistent_time };
}

/** Не меняем исходную дату, время, границу серии и параметры DST при изменении интервала. */
export function changeRecurrence(
  rule: SeriesRule,
  frequency: Frequency,
  interval: number,
): RecurrenceInput {
  return {
    frequency,
    interval,
    timezone: rule.timezone,
    weekly_slots: frequency === "weekly" ? rule.weekly_slots : [],
    until: rule.until,
    count: rule.count,
    ...recurrencePolicies(rule),
  };
}
export function segmentAt(series: SeriesOperation, at: string): SeriesSegment | undefined {
  const instant = Date.parse(at);
  return (
    [...series.segments]
      .reverse()
      .find(
        (segment) =>
          Date.parse(segment.effective_at) <= instant &&
          (!segment.until_at || instant < Date.parse(segment.until_at)),
      ) ?? series.segments.at(-1)
  );
}
export function needsConsent(impact: SeriesImpact): boolean {
  return impact.confirmed.length > 0 || impact.confirmed_schedule;
}
