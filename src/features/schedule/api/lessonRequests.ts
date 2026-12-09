import type { Schema } from "../../../shared/api/schema";
import { ApiError, api, readResponse } from "../../../shared/api/client";
import type { LessonOutcome } from "../../../shared/cabinet/model/types";

/** Ответ сервера на изменение занятия; разные роли пользуются собственными адресами. */
export type CabinetRole = "teacher" | "student" | "parent";
export type RequesterRole = CabinetRole;
export type RescheduleRequest = {
  id: string;
  lessonId: string;
  scope: "one" | "following";
  requesterRole: RequesterRole;
  kind: "reschedule" | "cancel";
  cardId: string;
  occurrences: { lessonId: string; startsAt: string; proposedStartsAt: string }[];
  reason: string | null;
  status: "pending" | "accepted" | "declined" | "withdrawn" | "expired" | "superseded";
  version: number;
  canResolve: boolean;
  canWithdraw: boolean;
};
export type AbsenceNotice = {
  id: string;
  requesterRole: RequesterRole;
  reason: string | null;
  status: "open" | "closed" | "withdrawn";
  version: number;
  canWithdraw: boolean;
};
export type CabinetLesson = {
  id: string;
  cardId: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: LessonOutcome;
  title: string;
  description: string | null;
  preparation: string | null;
  outcomeReason: string | null;
  version: number;
};
export type LessonActivity = { event: string; occurredAt: string; actorRole: RequesterRole | null };

type ChangeView = Pick<
  Schema<"ChangeRequestView">,
  "id" | "lesson_id" | "card_id" | "lesson_version" | "kind" | "reason" | "proposed_start" | "state"
>;
type Page = { items: ChangeView[]; next_after: string | null };
function toRequest(view: ChangeView, role: CabinetRole): RescheduleRequest {
  return {
    id: view.id,
    lessonId: view.lesson_id,
    scope: "one",
    requesterRole: role,
    kind: view.kind,
    cardId: view.card_id,
    occurrences: view.proposed_start
      ? [
          {
            lessonId: view.lesson_id,
            startsAt: view.proposed_start,
            proposedStartsAt: view.proposed_start,
          },
        ]
      : [],
    reason: view.reason,
    status: view.state === "rejected" ? "declined" : view.state,
    version: view.lesson_version,
    canResolve: role === "teacher" && view.state === "pending",
    canWithdraw: role !== "teacher" && view.state === "pending",
  };
}
const unavailable = async (): Promise<never> => {
  throw new ApiError(501, "unavailable", "Действие ещё не подключено к новому API.");
};
async function unsupported<T>(...args: unknown[]): Promise<T> {
  void args;
  return unavailable();
}

async function teacherRequests(lessonId: string): Promise<RescheduleRequest[]> {
  const items: RescheduleRequest[] = [];
  let after: string | null = null;
  do {
    const page: Page = await readResponse(
      api.GET("/api/v1/lessons/{lesson_id}/change-requests", {
        params: {
          path: { lesson_id: lessonId },
          query: { limit: 100, ...(after ? { after_id: after } : {}) },
        },
      }),
    );
    items.push(...page.items.map((item) => toRequest(item, "teacher")));
    after = page.next_after;
  } while (after);
  return items;
}

export const lessonRequestsApi = {
  requests: (role: CabinetRole, lessonId: string): Promise<RescheduleRequest[]> =>
    role === "teacher" ? teacherRequests(lessonId) : Promise.resolve([]),
  resolve: async (role: CabinetRole, item: RescheduleRequest, decision: "accept" | "decline") => {
    if (role !== "teacher") return unavailable();
    const result = await readResponse(
      api.POST("/api/v1/lessons/{lesson_id}/change-requests/{request_id}/decision", {
        params: { path: { lesson_id: item.lessonId, request_id: item.id } },
        body: {
          expected_version: item.version,
          state: decision === "accept" ? "accepted" : "rejected",
        },
      }),
    );
    return toRequest(result, "teacher");
  },
  withdraw: unsupported<RescheduleRequest>,
  notices: async (...args: unknown[]): Promise<AbsenceNotice[]> => {
    void args;
    return [];
  },
  sendNotice: unsupported<AbsenceNotice>,
  withdrawNotice: unsupported<AbsenceNotice>,
  proposeFamily: unsupported<RescheduleRequest>,
  lessons: unsupported<CabinetLesson[]>,
  lesson: unsupported<CabinetLesson>,
  activity: async (...args: unknown[]): Promise<LessonActivity[]> => {
    void args;
    return [];
  },
};
