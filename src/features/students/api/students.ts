import type { Schema } from "../../../shared/api/schema";
import { ApiError, api, readResponse, allPages } from "../../../shared/api/client";

export type CardStatus = "active" | "archived";
export type CabinetRole = "student" | "parent";
export type TeacherCard = {
  id: string;
  name: string;
  note: string | null;
  hasStudentAccount: boolean;
  status: CardStatus;
};
export type CabinetCard = {
  id: string;
  name: string;
  teacherName: string | null;
  archived: boolean;
  canManageSchedule: boolean;
  subject: string | null;
};
export type CardEdit = { name?: string; note?: string | null };
export type Invitation = { id: string; expiresAt: string; welcome: string | null };
export type ParentAccess = { id: string; parentName: string | null };
export type IssuedInvitation = { id: string; expiresAt: string; url: string };

type CardView = Schema<"CardView">;

const toCard = (view: CardView): TeacherCard => ({
  id: view.id,
  name: view.name,
  note: view.notes,
  hasStudentAccount: view.account_id !== null,
  status: view.archived ? "archived" : "active",
});

export function invitationUrl(token: string, kind: "invite" | "parent-invite" = "invite"): string {
  return `${window.location.origin}/${kind}#token=${encodeURIComponent(token)}`;
}
export function tokenFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}
function issuedInvitation(view: Schema<"InvitationView">, role: CabinetRole): IssuedInvitation {
  return {
    id: view.id,
    expiresAt: view.expires_at,
    url: invitationUrl(view.token, role === "parent" ? "parent-invite" : "invite"),
  };
}
export function editBody(
  card: TeacherCard,
  edit: CardEdit,
): { name?: string; notes?: string | null } | null {
  const body: { name?: string; notes?: string | null } = {};
  if (edit.name !== undefined && edit.name.trim() !== card.name) body.name = edit.name.trim();
  const notes = edit.note?.trim() || null;
  if (edit.note !== undefined && notes !== card.note) body.notes = notes;
  return Object.keys(body).length ? body : null;
}
export const studentsApi = {
  schedulingResponsibility: (cardId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/students/cards/{card_id}/responsibilities/scheduling", {
        signal,
        params: { path: { card_id: cardId } },
      }),
    ),
  assignScheduling: (cardId: string, accountId: string) =>
    readResponse(
      api.PUT("/api/v1/students/cards/{card_id}/responsibilities/scheduling", {
        params: { path: { card_id: cardId } },
        body: { account_id: accountId },
      }),
    ),
  cards: async (signal?: AbortSignal) =>
    (
      await allPages(
        (page) =>
          readResponse(
            api.GET("/api/v1/students/cards", {
              signal,
              params: { query: { ...page, include_archived: true } },
            }),
          ),
        signal,
      )
    ).map(toCard),
  card: async (id: string) =>
    toCard(
      await readResponse(
        api.GET("/api/v1/students/cards/{card_id}", { params: { path: { card_id: id } } }),
      ),
    ),
  create: async (name: string, note?: string) =>
    toCard(
      await readResponse(
        api.POST("/api/v1/students/cards", {
          body: {
            name: name.trim(),
            notes: note?.trim() || null,
          },
        }),
      ),
    ),
  edit: async (card: TeacherCard, edit: CardEdit) => {
    const body = editBody(card, edit);
    return body
      ? toCard(
          await readResponse(
            api.PATCH("/api/v1/students/cards/{card_id}", {
              params: { path: { card_id: card.id } },
              body: body,
            }),
          ),
        )
      : card;
  },
  archive: async (card: TeacherCard) =>
    toCard(
      await readResponse(
        api.POST("/api/v1/students/cards/{card_id}/archive", {
          params: { path: { card_id: card.id } },
        }),
      ),
    ),
  restore: async (card: TeacherCard) =>
    toCard(
      await readResponse(
        api.POST("/api/v1/students/cards/{card_id}/restore", {
          params: { path: { card_id: card.id } },
        }),
      ),
    ),
  invite: async (id: string, role: CabinetRole, welcome?: string) => {
    const view = await readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/students/cards/{card_id}/adult-invitations"
          : "/api/v1/students/cards/{card_id}/invitation",
        {
          params: { path: { card_id: id } },
          body: welcome === undefined ? {} : { welcome: welcome.trim() || null },
        },
      ),
    );
    return issuedInvitation(view, role);
  },
  account: (cardId: string, signal?: AbortSignal) =>
    readResponse(
      api.GET("/api/v1/students/cards/{card_id}/account", {
        signal,
        params: { path: { card_id: cardId } },
      }),
    ),
  disconnectStudent: (cardId: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}/connection", {
        params: { path: { card_id: cardId } },
      }),
    ),
  reissueAdultInvitation: async (cardId: string, invitationId: string) =>
    issuedInvitation(
      await readResponse(
        api.POST("/api/v1/students/cards/{card_id}/adult-invitations/{invitation_id}/reissue", {
          params: { path: { card_id: cardId, invitation_id: invitationId } },
        }),
      ),
      "parent",
    ),
  revokeStudentInvitation: (id: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}/invitation", {
        params: { path: { card_id: id } },
      }),
    ),
  adultInvitations: async (id: string, signal?: AbortSignal) =>
    (
      await readResponse(
        api.GET("/api/v1/students/cards/{card_id}/adult-invitations", {
          signal,
          params: { path: { card_id: id } },
        }),
      )
    ).map((view): Invitation => ({
      id: view.id,
      expiresAt: view.expires_at,
      welcome: view.welcome,
    })),
  revokeAdultInvitation: (cardId: string, id: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}/adult-invitations/{invitation_id}", {
        params: { path: { card_id: cardId, invitation_id: id } },
      }),
    ),
  parentAccess: async (id: string, signal?: AbortSignal) =>
    (
      await readResponse(
        api.GET("/api/v1/students/cards/{card_id}/adults", {
          signal,
          params: { path: { card_id: id } },
        }),
      )
    ).map((view): ParentAccess => ({ id: view.account_id, parentName: view.display_name })),
  revokeParentAccess: (cardId: string, id: string) =>
    readResponse(
      api.DELETE("/api/v1/students/cards/{card_id}/adults/{account_id}", {
        params: { path: { card_id: cardId, account_id: id } },
      }),
    ),
  preview: (token: string, role: CabinetRole, signal?: AbortSignal) =>
    readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/adult-invitations/preview"
          : "/api/v1/student-invitations/preview",
        { body: { token }, signal },
      ),
    ),
  accept: async (token: string, role: CabinetRole) => {
    const result = await readResponse(
      api.POST(
        role === "parent"
          ? "/api/v1/adult-invitations/accept"
          : "/api/v1/student-invitations/accept",
        {
          body: {
            token,
          },
        },
      ),
    );
    return { role, cardId: result.card_id };
  },
  disconnectMyCard: (role: CabinetRole, cardId: string) =>
    readResponse(
      api.DELETE(
        role === "parent"
          ? "/api/v1/me/students/{card_id}/connection"
          : "/api/v1/me/teachers/{card_id}/connection",
        { params: { path: { card_id: cardId } } },
      ),
    ),
  myCards: async (role: CabinetRole, signal?: AbortSignal): Promise<CabinetCard[]> =>
    (
      await allPages(
        (page) =>
          readResponse(
            api.GET(role === "parent" ? "/api/v1/me/students" : "/api/v1/me/teachers", {
              signal,
              params: { query: page },
            }),
          ),
        signal,
      )
    ).map((view) => ({
      id: view.card_id,
      name:
        ("student_name" in view && typeof view.student_name === "string"
          ? view.student_name
          : null) ??
        view.teacher_name ??
        "",
      teacherName: view.teacher_name,
      archived: view.archived,
      canManageSchedule: view.can_manage_schedule === true,
      subject: null,
    })),
  myCard: async (role: CabinetRole, id: string, signal?: AbortSignal): Promise<CabinetCard> => {
    const card = (await studentsApi.myCards(role, signal)).find((item) => item.id === id);
    if (!card) throw new ApiError(404, "student_card_not_found");
    if (role === "parent") {
      const profiles = await allPages(
        (page) =>
          readResponse(
            api.GET("/api/v1/me/students/{card_id}/profiles", {
              signal,
              params: { path: { card_id: id }, query: page },
            }),
          ),
        signal,
      );
      return {
        ...card,
        subject:
          profiles
            .map((profile) => profile.subject)
            .filter(Boolean)
            .join(", ") || null,
      };
    }
    return card;
  },
};
export type StudentsApi = typeof studentsApi;

export type StudentsErrorCode =
  | "invitationUnavailable"
  | "alreadyAccepted"
  | "alreadyLinked"
  | "acceptConflict"
  | "openLessons"
  | "versionConflict"
  | "notFound"
  | "tooManyRequests"
  | "unauthenticated"
  | "validation"
  | "unavailable";
export function studentsErrorCode(error: unknown): StudentsErrorCode {
  if (!(error instanceof ApiError)) return "unavailable";
  switch (error.code) {
    case "invitation_invalid":
      return "invitationUnavailable";
    case "student_already_connected":
    case "adult_already_connected":
      return "alreadyLinked";
    case "authentication_required":
      return "unauthenticated";
  }
  if (error.status === 404) return "notFound";
  if (error.status === 429) return "tooManyRequests";
  if (error.status === 422) return "validation";
  return "unavailable";
}
