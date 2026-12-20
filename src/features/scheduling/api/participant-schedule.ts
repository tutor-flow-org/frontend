import type { Schema } from "../../../shared/api/schema";
import { api, readResponse, allPages } from "../../../shared/api/client";
import type { CabinetRole } from "../../students/api/students";
import { recurrencePolicies } from "./series-operations";

export type Confirmation = Schema<"ConfirmationView">;
export type LessonState = Pick<
  Schema<"OwnLessonView">,
  | "id"
  | "card_id"
  | "starts_at"
  | "duration_minutes"
  | "title"
  | "subject"
  | "outcome"
  | "cancelled"
  | "participation_cancelled"
>;
export type OwnLesson = LessonState &
  Partial<
    Pick<
      Schema<"OwnLessonView">,
      | "delivery_format"
      | "profile_subject"
      | "cancellation_reason"
      | "participation_cancellation_reason"
    >
  > &
  Pick<
    Schema<"OwnLessonView">,
    "version" | "can_reply" | "confirmation" | "group" | "series_id" | "meeting_url"
  >;
export type OwnSeries = {
  id: string;
  version: number;
  can_reply: boolean;
  deleted: boolean;
  segments: { id: string; title: string | null; confirmation: Confirmation }[];
};
export type ChangeKind = Schema<"ChangeKind">;
export type ChangeRequest = Pick<
  Schema<"ChangeRequestView">,
  | "id"
  | "lesson_id"
  | "card_id"
  | "author_id"
  | "lesson_version"
  | "kind"
  | "reason"
  | "proposed_start"
  | "state"
>;
export type Slot = Schema<"SlotView">;
export type Booking = Pick<
  Schema<"BookingView">,
  "id" | "card_id" | "starts_at" | "ends_at" | "expires_at" | "state" | "lesson_id"
>;
export type HoursWindow = Schema<"WindowView">;
export type Hours = { card_id: string; version: number; free: HoursWindow[]; busy: HoursWindow[] };

type Answer = "accepted" | "declined";
function windowInput(window: HoursWindow) {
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
}
export const participantSchedule = {
  lesson: (role: CabinetRole, cardId: string, lessonId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lessons/{lesson_id}"
          : "/api/v1/me/teachers/{card_id}/lessons/{lesson_id}",
        { signal, params: { path: { card_id: cardId, lesson_id: lessonId } } },
      ),
    ),
  lessons: (role: CabinetRole, cardId: string, from: string, to: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET(
            role === "parent"
              ? "/api/v1/me/students/{card_id}/lessons"
              : "/api/v1/me/teachers/{card_id}/lessons",
            { signal, params: { path: { card_id: cardId }, query: { ...page, ...{ from, to } } } },
          ),
        ),
      signal,
    ),
  reply: (role: CabinetRole, item: OwnLesson, answer: Answer) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lessons/{lesson_id}/reply"
          : "/api/v1/me/teachers/{card_id}/lessons/{lesson_id}/reply",
        {
          params: { path: { card_id: item.card_id, lesson_id: item.id } },
          body: {
            expected_version: item.version,
            answer,
          },
        },
      ),
    ),
  series: (role: CabinetRole, cardId: string, seriesId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lesson-series/{series_id}"
          : "/api/v1/me/teachers/{card_id}/lesson-series/{series_id}",
        { signal, params: { path: { card_id: cardId, series_id: seriesId } } },
      ),
    ),
  replySeries: (role: CabinetRole, cardId: string, item: OwnSeries, answer: Answer) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lesson-series/{series_id}/reply"
          : "/api/v1/me/teachers/{card_id}/lesson-series/{series_id}/reply",
        {
          params: { path: { card_id: cardId, series_id: item.id } },
          body: {
            expected_version: item.version,
            answer,
          },
        },
      ),
    ),
  changes: (role: CabinetRole, item: OwnLesson, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET(
            role === "parent"
              ? "/api/v1/me/students/{card_id}/lessons/{lesson_id}/change-requests"
              : "/api/v1/me/teachers/{card_id}/lessons/{lesson_id}/change-requests",
            {
              signal,
              params: { path: { card_id: item.card_id, lesson_id: item.id }, query: page },
            },
          ),
        ),
      signal,
    ),
  change: (
    role: CabinetRole,
    item: OwnLesson,
    kind: ChangeKind,
    reason: string | null,
    proposedStart: string | null,
  ) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lessons/{lesson_id}/change-requests"
          : "/api/v1/me/teachers/{card_id}/lessons/{lesson_id}/change-requests",
        {
          params: { path: { card_id: item.card_id, lesson_id: item.id } },
          body: {
            expected_version: item.version,
            kind,
            reason,
            proposed_start: kind === "reschedule" ? proposedStart : null,
          },
        },
      ),
    ),
  withdrawChange: (role: CabinetRole, item: OwnLesson, requestId: string) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/lessons/{lesson_id}/change-requests/{request_id}/withdraw"
          : "/api/v1/me/teachers/{card_id}/lessons/{lesson_id}/change-requests/{request_id}/withdraw",
        {
          params: { path: { card_id: item.card_id, lesson_id: item.id, request_id: requestId } },
          body: { expected_version: item.version },
        },
      ),
    ),
  slots: (role: CabinetRole, cardId: string, from: string, to: string, signal?: AbortSignal) =>
    readResponse(
      api.GET(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/available-slots"
          : "/api/v1/me/teachers/{card_id}/available-slots",
        { signal, params: { path: { card_id: cardId }, query: { from, to } } },
      ),
    ),
  bookings: (role: CabinetRole, cardId: string, signal?: AbortSignal) =>
    allPages(
      (page) =>
        readResponse(
          api.GET(
            role === "parent"
              ? "/api/v1/me/students/{card_id}/bookings"
              : "/api/v1/me/teachers/{card_id}/bookings",
            { signal, params: { path: { card_id: cardId }, query: page } },
          ),
        ),
      signal,
    ),
  book: (role: CabinetRole, cardId: string, slot: Slot, requestId: string) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/bookings"
          : "/api/v1/me/teachers/{card_id}/bookings",
        {
          params: { path: { card_id: cardId } },
          body: {
            publication_id: slot.publication_id,
            expected_version: slot.version,
            starts_at: slot.starts_at,
            request_id: requestId,
          },
        },
      ),
    ),
  withdrawBooking: (role: CabinetRole, cardId: string, bookingId: string) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/bookings/{booking_id}/withdraw"
          : "/api/v1/me/teachers/{card_id}/bookings/{booking_id}/withdraw",
        { params: { path: { card_id: cardId, booking_id: bookingId } } },
      ),
    ),
  hours: (role: CabinetRole, cardId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/availability"
          : "/api/v1/me/teachers/{card_id}/availability",
        { signal, params: { path: { card_id: cardId } } },
      ),
    ),
  saveHours: (role: CabinetRole, hours: Hours, timezone: string) =>
    readResponse(
      api.PUT(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/availability"
          : "/api/v1/me/teachers/{card_id}/availability",
        {
          params: { path: { card_id: hours.card_id } },
          body: {
            expected_version: hours.version,
            timezone,
            free: hours.free.map(windowInput),
            busy: hours.busy.map(windowInput),
          },
        },
      ),
    ),
};
