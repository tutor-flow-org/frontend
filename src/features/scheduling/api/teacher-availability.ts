import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";
import { recurrencePolicies } from "./series-operations";
import type { GroupPrice } from "../../groups/api/groups";

export type Recurrence = Omit<
  Schema<"RuleView">,
  "first_date" | "starts_at" | "duration_minutes" | "ambiguous_time" | "nonexistent_time"
> &
  ReturnType<typeof recurrencePolicies>;
export type AvailabilityWindow = {
  starts_at: string;
  ends_at: string;
  recurrence: Recurrence | null;
};
export type PublicationInput = {
  windows: AvailabilityWindow[];
  timezone: string;
  duration_minutes: number;
  step_minutes: number;
  break_minutes: number;
  price: GroupPrice;
  mode: "instant" | "approval";
  audience: { all_connected: boolean; card_ids: string[]; group_ids: string[] };
};
export type Publication = PublicationInput & {
  id: string;
  version: number;
  active: boolean;
  lesson_id: string | null;
};
function toPublication(view: Schema<"PublicationView">): Publication {
  return {
    ...view,
    price: { ...view.price, currency: view.price.currency ?? "RUB" },
    audience: {
      all_connected: view.audience.all_connected ?? true,
      card_ids: view.audience.card_ids ?? [],
      group_ids: view.audience.group_ids ?? [],
    },
    windows: view.windows.map(({ starts_at, ends_at, recurrence }) => ({
      starts_at,
      ends_at,
      recurrence: recurrence
        ? {
            frequency: recurrence.frequency,
            interval: recurrence.interval,
            timezone: recurrence.timezone,
            weekly_slots: recurrence.weekly_slots,
            until: recurrence.until,
            count: recurrence.count,
            ...recurrencePolicies(recurrence),
          }
        : null,
    })),
  };
}
export type Booking = Pick<
  Schema<"BookingView">,
  | "id"
  | "card_id"
  | "publication_id"
  | "starts_at"
  | "ends_at"
  | "expires_at"
  | "state"
  | "lesson_id"
>;
export function publicationInput(value: PublicationInput): PublicationInput {
  return {
    timezone: value.timezone,
    duration_minutes: value.duration_minutes,
    step_minutes: value.step_minutes,
    break_minutes: value.break_minutes,
    price: value.price,
    mode: value.mode,
    audience: value.audience,
    windows: value.windows.map((window) => {
      const r = window.recurrence;
      return {
        starts_at: window.starts_at,
        ends_at: window.ends_at,
        recurrence: r
          ? {
              frequency: r.frequency,
              interval: r.interval,
              timezone: r.timezone,
              weekly_slots: r.weekly_slots,
              until: r.until,
              count: r.count,
              ...recurrencePolicies(r),
            }
          : null,
      };
    }),
  };
}
export const teacherAvailability = {
  timeOptions: (lessonId: string, version: number, startsAt: string[]) =>
    readResponse(
      api.POST("/api/v1/lessons/{lesson_id}/time-options", {
        params: { path: { lesson_id: lessonId } },
        body: { expected_version: version, starts_at: startsAt },
      }),
    ),
  list: async (signal?: AbortSignal) =>
    (
      await allPages(
        (page) =>
          readResponse(api.GET("/api/v1/availability", { params: { query: page }, signal })),
        signal,
      )
    ).map(toPublication),
  create: (input: PublicationInput) =>
    readResponse(api.POST("/api/v1/availability", { body: publicationInput(input) })),
  update: (publication: Publication, input: PublicationInput) =>
    readResponse(
      api.PUT("/api/v1/availability/{publication_id}", {
        params: { path: { publication_id: publication.id } },
        body: {
          ...publicationInput(input),
          expected_version: publication.version,
        },
      }),
    ),
  remove: (publication: Publication) =>
    readResponse(
      api.DELETE("/api/v1/availability/{publication_id}", {
        params: {
          path: { publication_id: publication.id },
          query: { expected_version: publication.version },
        },
      }),
    ),
  bookings: (signal?: AbortSignal) =>
    allPages(
      (page) => readResponse(api.GET("/api/v1/bookings", { params: { query: page }, signal })),
      signal,
    ),
  decide: (bookingId: string, state: "accepted" | "rejected") =>
    readResponse(
      api.POST("/api/v1/bookings/{booking_id}/decision", {
        params: { path: { booking_id: bookingId } },
        body: { state },
      }),
    ),
};
