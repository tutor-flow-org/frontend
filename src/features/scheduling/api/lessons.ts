import type { Schema } from "../../../shared/api/schema";
import { ApiError, api, readResponse, allPages, describeError } from "../../../shared/api/client";
import type { LessonOutcome, ScheduleLesson } from "../../../shared/cabinet/model/types";
import { zonedParts, zonedToUtc } from "../../../shared/dates/zoned";
import type { GroupPrice } from "../../groups/api/groups";

/** Адаптер к текущему HTTP-контракту scheduling. */
export type Attendance = Schema<"Attendance">;
type Participant = Pick<
  Schema<"ParticipantView">,
  "card_id" | "name" | "attendance" | "price" | "profile_id" | "profile_subject" | "cancelled"
> & { confirmation: Pick<Schema<"TeacherConfirmationView">, "state" | "deadline"> };
type LessonView = Pick<
  Schema<"LessonView">,
  | "id"
  | "starts_at"
  | "duration_minutes"
  | "title"
  | "subject"
  | "cancellation_reason"
  | "cancelled"
  | "outcome"
  | "version"
  | "group"
> &
  Partial<
    Pick<
      Schema<"LessonView">,
      "private_notes" | "total_price" | "completion_notes" | "original_date"
    >
  > &
  Pick<Schema<"LessonView">, "meeting_url"> &
  Partial<Pick<Schema<"LessonOperationView">, "warnings" | "more_warnings">> & {
    series_id?: Schema<"LessonView">["series_id"];
    participants: Participant[];
  };
type LessonPage = {
  items: LessonView[];
  next_after?: Schema<"LessonPage_LessonView_">["next_after"];
};

export type LiveLesson = {
  id: string;
  cardId: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: LessonOutcome;
  title: string;
  description: string | null;
  preparation: string | null;
  privateNote: string | null;
  outcomeReason: string | null;
  seriesId: string | null;
  seriesPosition: number | null;
  originalDate?: string | null;
  group?: { id: string; name: string } | null;
  participants?: Participant[];
  totalPrice?: GroupPrice;
  completionNotes?: string | null;
  meetingUrl?: string | null;
  warnings?: { code: string; event_id: string }[];
  moreWarnings?: boolean;
  isSeriesException: boolean;
  usesSeriesContent: boolean;
  version: number;
};

export type LessonContent = {
  title: string;
  description: string | null;
  preparation: string | null;
  privateNote: string | null;
};
export type LessonChange = {
  version: number;
  event: string;
  occurredAt: string;
  before: { starts_at?: string; status?: string } | null;
  after: { starts_at?: string; status?: string } | null;
  changedFields: string[];
  reason: string | null;
};
export type LiveSeries = {
  id: string;
  timezone: string;
  version: number;
  template: LessonContent;
  lessons: LiveLesson[];
};
export type SeriesOccurrence = { position: number; startsAt: string; conflicts: boolean };
export type ReschedulePlan = { occurrences: SeriesOccurrence[]; preserved: number };
export type NewLessonParticipant = { cardId: string; profileId?: string; price?: string };
export type NewLessonInput = {
  cardId: string;
  startsAt: string;
  durationMinutes: number;
  title: string;
  clientRequestId: string;
  price?: string;
  profileId?: string;
  timezone?: string;
  groupId?: string;
  confirmation?: boolean;
  participants?: NewLessonParticipant[];
};
export type NewSeriesInput = {
  cardId: string;
  firstLocalStart: string;
  timezone: string;
  count: number;
  durationMinutes: number;
  title: string;
  clientRequestId: string;
  price?: string;
  profileId?: string;
  groupId?: string;
  confirmation?: boolean;
  participants?: NewLessonParticipant[];
  recurrence?: Schema<"RecurrenceInput">;
};
export const MAX_WINDOW_DAYS = 62;

export function toLesson(view: LessonView): LiveLesson {
  const status: LessonOutcome = view.cancelled
    ? "cancelled"
    : view.outcome === "held"
      ? "completed"
      : view.outcome === "not_held"
        ? "no_show"
        : "scheduled";
  return {
    id: view.id,
    cardId: view.participants[0]?.card_id ?? view.group?.id ?? "",
    startsAt: view.starts_at,
    endsAt: new Date(
      new Date(view.starts_at).getTime() + view.duration_minutes * 60_000,
    ).toISOString(),
    durationMinutes: view.duration_minutes,
    status,
    title: view.title ?? view.subject ?? "",
    description: null,
    preparation: null,
    privateNote: view.private_notes ?? null,
    outcomeReason: view.cancellation_reason,
    seriesId: view.series_id ?? null,
    seriesPosition: null,
    originalDate: view.original_date,
    group: view.group,
    participants: view.participants,
    totalPrice: view.total_price,
    completionNotes: view.completion_notes,
    meetingUrl: view.meeting_url ?? null,
    warnings: view.warnings,
    moreWarnings: view.more_warnings,
    isSeriesException: false,
    usesSeriesContent: false,
    version: view.version,
  };
}

export function toScheduleLesson(lesson: LiveLesson, timeZone: string): ScheduleLesson {
  const { date, time } = zonedParts(lesson.startsAt, timeZone);
  return {
    id: lesson.id,
    title: lesson.title,
    studentId: lesson.group?.id ?? lesson.cardId,
    participantIds: lesson.participants?.map((part) => part.card_id),
    date,
    start: time,
    durationMin: lesson.durationMinutes,
    type: lesson.group || (lesson.participants?.length ?? 0) > 1 ? "group" : "individual",
    ...(lesson.group ? { groupTitle: lesson.group.name } : {}),
    recurring: lesson.seriesId !== null,
    status: lesson.status,
  };
}

export function lessonWarning(lesson: LiveLesson): string | null {
  if (!lesson.warnings?.length) return null;
  const kinds = new Set(lesson.warnings.map((warning) => warning.code));
  const labels = [
    ...(kinds.has("lesson_overlap") ? ["другими занятиями"] : []),
    ...(kinds.has("calendar_block_overlap") ? ["личными блоками"] : []),
  ];
  return `Занятие сохранено, но пересекается с ${labels.length ? labels.join(" и ") : "другими событиями"}.`;
}
function recipients(
  input: Pick<NewLessonInput, "groupId" | "cardId" | "profileId" | "price" | "participants">,
) {
  return input.groupId
    ? { group_id: input.groupId }
    : {
        participants: (
          input.participants ?? [
            { cardId: input.cardId, profileId: input.profileId, price: input.price },
          ]
        ).map((person) => ({
          card_id: person.cardId,
          ...(person.profileId ? { profile_id: person.profileId } : {}),
          ...(person.price !== undefined ? { price: { amount: person.price } } : {}),
        })),
      };
}
const unsupported = (): never => {
  throw new ApiError(
    501,
    "unavailable",
    "Действие будет доступно после обновления интерфейса расписания.",
  );
};
async function unavailable<T>(...args: unknown[]): Promise<T> {
  void args;
  return unsupported();
}

export const lessonsApi = {
  needsCompletion: async (
    from: string,
    to: string,
    signal?: AbortSignal,
  ): Promise<LiveLesson[]> => {
    const items = await allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lessons/needs-completion", {
            signal,
            params: { query: { from, to, ...page } },
          }),
        ),
      signal,
    );
    return items.map(toLesson);
  },
  list: async (from: string, to: string, signal?: AbortSignal): Promise<LiveLesson[]> => {
    const results: LiveLesson[] = [];
    let after: LessonPage["next_after"] = null;
    do {
      signal?.throwIfAborted();
      const page: LessonPage = await readResponse(
        api.GET("/api/v1/lessons", {
          signal,
          params: {
            query: {
              from,
              to,
              limit: 100,
              ...(after ? { after_start: after.starts_at, after_id: after.id } : {}),
            },
          },
        }),
      );
      results.push(...page.items.map(toLesson));
      after = page.next_after;
    } while (after);
    return results;
  },
  get: async (id: string, signal?: AbortSignal) =>
    toLesson(
      await readResponse(
        api.GET("/api/v1/lessons/{lesson_id}", { signal, params: { path: { lesson_id: id } } }),
      ),
    ),
  create: async (input: NewLessonInput) =>
    toLesson(
      await readResponse(
        api.POST("/api/v1/lessons", {
          body: {
            starts_at: input.startsAt,
            duration_minutes: input.durationMinutes,
            title: input.title || null,
            ...recipients(input),
            ...(input.timezone ? { timezone: input.timezone } : {}),
            ...(input.confirmation !== undefined ? { confirmation: input.confirmation } : {}),
            request_id: input.clientRequestId,
          },
        }),
      ),
    ),
  update: async (lesson: LiveLesson, changes: Partial<LessonContent>) =>
    toLesson(
      await readResponse(
        api.PATCH("/api/v1/lessons/{lesson_id}", {
          params: { path: { lesson_id: lesson.id } },
          body: {
            expected_version: lesson.version,
            ...(changes.title !== undefined ? { title: changes.title } : {}),
            ...(changes.privateNote !== undefined ? { private_notes: changes.privateNote } : {}),
          },
        }),
      ),
    ),
  setMeetingUrl: async (lesson: LiveLesson, meetingUrl: string | null) =>
    toLesson(
      await readResponse(
        api.PUT("/api/v1/lessons/{lesson_id}/meeting-link", {
          params: { path: { lesson_id: lesson.id } },
          body: { expected_version: lesson.version, meeting_url: meetingUrl },
        }),
      ),
    ),
  reschedule: async (lesson: LiveLesson, startsAt: string, durationMinutes: number) =>
    toLesson(
      await readResponse(
        api.PATCH("/api/v1/lessons/{lesson_id}", {
          params: { path: { lesson_id: lesson.id } },
          body: {
            expected_version: lesson.version,
            starts_at: startsAt,
            duration_minutes: durationMinutes,
          },
        }),
      ),
    ),
  remove: async (lesson: LiveLesson) =>
    readResponse(
      api.DELETE("/api/v1/lessons/{lesson_id}", {
        params: { path: { lesson_id: lesson.id }, query: { expected_version: lesson.version } },
      }),
    ),
  cancel: async (lesson: LiveLesson, reason?: string) =>
    toLesson(
      await readResponse(
        api.POST("/api/v1/lessons/{lesson_id}/cancellation", {
          params: { path: { lesson_id: lesson.id } },
          body: {
            expected_version: lesson.version,
            cancelled: true,
            ...(reason?.trim() ? { reason: reason.trim() } : {}),
          },
        }),
      ),
    ),
  restore: async (lesson: LiveLesson) =>
    toLesson(
      await readResponse(
        api.POST("/api/v1/lessons/{lesson_id}/cancellation", {
          params: { path: { lesson_id: lesson.id } },
          body: {
            expected_version: lesson.version,
            cancelled: false,
          },
        }),
      ),
    ),
  attendance: async (
    lesson: LiveLesson,
    status: "completed" | "no_show",
    reason?: string,
    attendance?: { card_id: string; attendance: Attendance }[],
    payments?: Schema<"CompletionPayment">[],
  ) =>
    toLesson(
      await readResponse(
        api.POST("/api/v1/lessons/{lesson_id}/completion", {
          params: { path: { lesson_id: lesson.id } },
          body: {
            expected_version: lesson.version,
            outcome: status === "completed" ? "held" : "not_held",
            ...(payments?.length ? { payments } : {}),
            attendance:
              attendance ??
              (lesson.cardId
                ? [
                    {
                      card_id: lesson.cardId,
                      attendance: status === "completed" ? "present" : "absent",
                    },
                  ]
                : []),
            ...(reason?.trim() ? { notes: reason.trim() } : {}),
          },
        }),
      ),
    ),
  resetAttendance: unavailable<LiveLesson>,
  recordCompleted: unavailable<LiveLesson>,
  history: async (id: string, signal?: AbortSignal): Promise<LessonChange[]> => {
    const rows = await allPages(
      (page) =>
        readResponse(
          api.GET("/api/v1/lessons/{lesson_id}/history", {
            params: { path: { lesson_id: id }, query: page },
            signal,
          }),
        ),
      signal,
    );
    return rows.map((row) => ({
      version: row.lesson.version,
      event: row.kind,
      occurredAt: row.happened_at,
      before: null,
      after: { starts_at: row.lesson.starts_at },
      changedFields: [],
      reason: null,
    }));
  },
  previewSeries: unavailable<SeriesOccurrence[]>,
  createSeries: async (
    input: NewSeriesInput,
  ): Promise<{
    lessons: LiveLesson[];
    conflicts: { code: string; local_date: string; local_time: string }[];
    loadError?: string;
  }> => {
    const startsAt = zonedToUtc(
      input.firstLocalStart.slice(0, 10),
      input.firstLocalStart.slice(11, 16),
      input.timezone,
      input.recurrence?.ambiguous_time ?? undefined,
    );
    const series = await readResponse(
      api.POST("/api/v1/lesson-series", {
        body: {
          recurrence: {
            ...(input.recurrence ?? { frequency: "weekly", count: input.count }),
            starts_at: startsAt,
            timezone: input.timezone,
          },
          lesson: {
            starts_at: startsAt,
            timezone: input.timezone,
            duration_minutes: input.durationMinutes,
            title: input.title || null,
            ...recipients(input),
            ...(input.confirmation !== undefined ? { confirmation: input.confirmation } : {}),
          },
          request_id: input.clientRequestId,
        },
      }),
    );
    const from = startsAt;
    const to = new Date(
      new Date(startsAt).getTime() + (MAX_WINDOW_DAYS - 1) * 86_400_000,
    ).toISOString();
    try {
      return {
        lessons: (await lessonsApi.list(from, to)).filter(
          (lesson) => lesson.seriesId === series.id,
        ),
        conflicts: series.conflicts,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      return { lessons: [], conflicts: series.conflicts, loadError: describeError(error) };
    }
  },
  series: async (id: string): Promise<LiveSeries> => {
    const view = await readResponse(
      api.GET("/api/v1/lesson-series/{series_id}", { params: { path: { series_id: id } } }),
    );
    const first = view.segments[0];
    return {
      id: view.id,
      version: view.version,
      timezone: first?.recurrence.timezone ?? "UTC",
      template: {
        title: first?.template.title ?? "",
        description: null,
        preparation: null,
        privateNote: first?.template.private_notes ?? null,
      },
      lessons: [],
    };
  },
  updateSeriesContent: unavailable<LiveSeries>,
  cancelSeries: unavailable<LiveSeries>,
  previewSeriesMove: unavailable<ReschedulePlan>,
  proposeSeriesMove: unavailable<unknown>,
};

export type LessonsErrorCode =
  | "timeConflict"
  | "notLinked"
  | "stateConflict"
  | "versionConflict"
  | "createConflict"
  | "reschedulePending"
  | "absencePending"
  | "precondition"
  | "validation"
  | "notFound"
  | "tooManyRequests"
  | "unavailable";
export function lessonsErrorCode(error: unknown): LessonsErrorCode {
  if (!(error instanceof ApiError)) return "unavailable";
  if (["lesson_time_conflict", "series_time_conflict"].includes(error.code)) return "timeConflict";
  if (["version_conflict", "lesson_conflict", "series_conflict"].includes(error.code))
    return "versionConflict";
  if (error.code === "lesson_state_conflict") return "stateConflict";
  if (error.code === "validation_failed") return "validation";
  if (error.code === "resource_not_found") return "notFound";
  if (error.status === 429) return "tooManyRequests";
  return "unavailable";
}
