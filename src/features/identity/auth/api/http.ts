import type { Schema } from "../../../../shared/api/schema";
import { ApiError, api, readResponse } from "../../../../shared/api/client";
import {
  AuthError,
  type AuthApi,
  type AuthErrorCode,
  type Cabinets,
  type LoginContact,
} from "./types";

const loginContact = <T extends LoginContact>(contact: T) => ({
  login_contact: contact,
});

export function toAuthErrorCode(error: unknown): AuthErrorCode {
  if (!(error instanceof ApiError)) return "unknown";
  if (error.code === "invitation_invalid") return "invitationUnavailable";
  if (error.code === "challenge_invalid") return "invalidCode";
  if (error.code === "invalid_credentials") return "invalidCredentials";
  if (error.code === "invalid_contact") return "invalidContact";
  if (error.code === "invalid_password") return "weakPassword";
  if (error.code === "authentication_required") return "unauthenticated";
  if (error.status === 429) return "tooManyRequests";
  if (error.status === 0 || error.status >= 500) return "unavailable";
  if (error.status === 422) {
    const fields = error.fields.map((item) => item.field);
    if (fields.some((field) => field.startsWith("login_contact") || field === "contact"))
      return "invalidContact";
    if (fields.includes("password")) return "weakPassword";
    return "validation";
  }
  return "unknown";
}

async function call<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AuthError(toAuthErrorCode(error));
  }
}

type ProfileView = Schema<"Profile">;

const toProfile = (view: ProfileView) => ({
  displayName: view.display_name ?? "",
  timezone: view.timezone ?? "UTC",
});

export const readAccount = (signal?: AbortSignal) =>
  call(() => readResponse(api.GET("/api/v1/me", { signal })));

export function cabinetsOf({ roles }: Awaited<ReturnType<typeof readAccount>>): Cabinets {
  return {
    teacherEnabled: roles.includes("teacher"),
    studentAvailable: roles.includes("student"),
    parentAvailable: roles.includes("adult"),
  };
}

export const httpAuthApi: AuthApi = {
  startRegistration: (contact, token, kind) =>
    call(async () => {
      const response = token
        ? await readResponse(
            api.POST(
              kind === "adult"
                ? "/api/v1/adult-invitations/registrations"
                : "/api/v1/student-invitations/registrations",
              { body: { token, kind: contact.type, contact: contact.value } },
            ),
          )
        : await readResponse(
            api.POST("/api/v1/auth/registrations", {
              body: loginContact(contact),
            }),
          );
      return response.challenge_id;
    }),

  completeRegistration: ({ challengeId, code, password, invitationToken, invitationKind }) =>
    call(async () => {
      const body = { challenge_id: challengeId, code, password };
      if (invitationToken) {
        await readResponse(
          api.POST(
            invitationKind === "adult"
              ? "/api/v1/adult-invitations/registrations/complete"
              : "/api/v1/student-invitations/registrations/complete",
            { body: { ...body, token: invitationToken } },
          ),
        );
      } else {
        await readResponse(api.POST("/api/v1/auth/registrations/complete", { body }));
      }
    }),

  login: (contact, password) =>
    call(async () => {
      await readResponse(
        api.POST("/api/v1/auth/login", { body: { ...loginContact(contact), password } }),
      );
    }),

  startPasswordReset: (contact) =>
    call(async () => {
      const response = await readResponse(
        api.POST("/api/v1/auth/password-resets", { body: loginContact(contact) }),
      );
      return response.challenge_id;
    }),

  completePasswordReset: ({ challengeId, code, password }) =>
    call(async () => {
      await readResponse(
        api.POST("/api/v1/auth/password-resets/complete", {
          body: { challenge_id: challengeId, code, password },
        }),
      );
    }),

  cabinets: async (signal) => cabinetsOf(await readAccount(signal)),

  enableTeacherCabinet: () =>
    call(async () => {
      await readResponse(api.POST("/api/v1/me/roles/teacher"));
    }),

  profile: (signal) =>
    call(async () => toProfile(await readResponse(api.GET("/api/v1/me/profile", { signal })))),

  updateProfile: ({ displayName, timezone }) =>
    call(async () =>
      toProfile(
        await readResponse(
          api.PATCH("/api/v1/me/profile", {
            body: {
              display_name: displayName === "" ? null : displayName,
              timezone: timezone === "" ? null : timezone,
            },
          }),
        ),
      ),
    ),

  logout: () =>
    call(async () => {
      await readResponse(api.DELETE("/api/v1/auth/session"));
    }),
};
