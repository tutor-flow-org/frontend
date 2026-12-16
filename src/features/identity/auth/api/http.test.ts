import { testFetch } from "../../../../shared/api/test-fetch";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, clearApiContext } from "../../../../shared/api/client";
import { httpAuthApi, toAuthErrorCode } from "./http";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HTTP-контракты аккаунта", () => {
  it("регистрирует без CSRF и сохраняет профиль отдельной защищённой командой", async () => {
    clearApiContext();
    const calls: { url: string; method?: string; body: unknown; csrf: string | null }[] = [];
    const responses = [
      json({ challenge_id: "a" }, 202),
      json({ account: { roles: ["teacher"] }, csrf_token: "t2" }, 201),
      json({ display_name: "Илья", timezone: "UTC" }),
    ];
    vi.stubGlobal(
      "fetch",
      testFetch(async (url: string, init: RequestInit) => {
        calls.push({
          url,
          method: init.method,
          body: init.body ? JSON.parse(String(init.body)) : null,
          csrf: new Headers(init.headers).get("X-CSRF-Token"),
        });
        const response = responses.shift();
        if (!response) throw new Error("Missing test response");
        return response;
      }),
    );
    const contact = { type: "email", value: "a@b.ru" } as const;
    const challengeId = await httpAuthApi.startRegistration(contact);
    expect(challengeId).toBe("a");
    await httpAuthApi.completeRegistration({ challengeId, code: "12345678", password: "p" });
    await expect(
      httpAuthApi.updateProfile({ displayName: "Илья", timezone: "UTC" }),
    ).resolves.toEqual({ displayName: "Илья", timezone: "UTC" });
    expect(calls).toEqual([
      {
        url: "/api/v1/auth/registrations",
        method: "POST",
        body: { login_contact: contact },
        csrf: null,
      },
      {
        url: "/api/v1/auth/registrations/complete",
        method: "POST",
        body: { challenge_id: "a", code: "12345678", password: "p" },
        csrf: null,
      },
      {
        url: "/api/v1/me/profile",
        method: "PATCH",
        body: { display_name: "Илья", timezone: "UTC" },
        csrf: "t2",
      },
    ]);
  });

  it("восстановление пароля работает без сессии и CSRF", async () => {
    clearApiContext(true);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({ challenge_id: "reset-id" }, 202))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", testFetch(fetch));
    const contact = { type: "email", value: "reset@example.com" } as const;
    const challengeId = await httpAuthApi.startPasswordReset(contact);
    await httpAuthApi.completePasswordReset({
      challengeId,
      code: "12345678",
      password: "a synthetic password",
    });
    expect(
      fetch.mock.calls.map(([url, init]) => ({
        url,
        method: init.method,
        csrf: new Headers(init.headers).get("X-CSRF-Token"),
        body: JSON.parse(init.body),
      })),
    ).toEqual([
      {
        url: "/api/v1/auth/password-resets",
        method: "POST",
        csrf: null,
        body: { login_contact: contact },
      },
      {
        url: "/api/v1/auth/password-resets/complete",
        method: "POST",
        csrf: null,
        body: { challenge_id: "reset-id", code: "12345678", password: "a synthetic password" },
      },
    ]);
    clearApiContext();
  });

  it.each(["student", "adult"] as const)(
    "регистрация по приглашению %s использует отдельный маршрут",
    async (kind) => {
      clearApiContext();
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(json({ challenge_id: "a" }, 202))
        .mockResolvedValueOnce(json({ account_id: "x", csrf_token: "t" }, 201));
      vi.stubGlobal("fetch", testFetch(fetch));
      const challengeId = await httpAuthApi.startRegistration(
        { type: "phone", value: "+79991234567" },
        "tok",
        kind,
      );
      expect(challengeId).toBe("a");
      await httpAuthApi.completeRegistration({
        challengeId,
        code: "12345678",
        password: "p",
        invitationToken: "tok",
        invitationKind: kind,
      });
      expect(fetch).toHaveBeenCalledTimes(2);
      for (const [, init] of fetch.mock.calls) {
        expect(init.method).toBe("POST");
        expect(new Headers(init.headers).has("X-CSRF-Token")).toBe(false);
      }
      expect(fetch.mock.calls[0]?.[0]).toBe(`/api/v1/${kind}-invitations/registrations`);
      expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
        token: "tok",
        kind: "phone",
        contact: "+79991234567",
      });
      expect(fetch.mock.calls[1]?.[0]).toBe(`/api/v1/${kind}-invitations/registrations/complete`);
      expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({
        token: "tok",
        challenge_id: "a",
        code: "12345678",
        password: "p",
      });
    },
  );

  it("вход ребёнка, роли из /me, включение кабинета и пустой профиль", async () => {
    clearApiContext();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({ account: { roles: ["student"] }, csrf_token: "t" }))
      .mockResolvedValueOnce(json({ roles: ["student", "adult"] }))
      .mockResolvedValueOnce(json({ roles: ["teacher", "student", "adult"] }))
      .mockResolvedValueOnce(json({ display_name: null, timezone: null }));
    vi.stubGlobal("fetch", testFetch(fetch));
    const contact = { type: "child", value: "a5bafc14-16c0-4040-805a-a605c4048c3d" } as const;
    await httpAuthApi.login(contact, "p");
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
      login_contact: contact,
      password: "p",
    });
    await expect(httpAuthApi.cabinets()).resolves.toEqual({
      teacherEnabled: false,
      studentAvailable: true,
      parentAvailable: true,
    });
    expect(fetch.mock.calls[1]?.[0]).toBe("/api/v1/me");
    await httpAuthApi.enableTeacherCabinet();
    expect(fetch.mock.calls[2]?.[0]).toBe("/api/v1/me/roles/teacher");
    expect(fetch.mock.calls[2]?.[1].method).toBe("POST");
    expect(new Headers(fetch.mock.calls[2]?.[1].headers).get("X-CSRF-Token")).toBe("t");
    await expect(httpAuthApi.profile()).resolves.toEqual({ displayName: "", timezone: "UTC" });
  });
});

describe("toAuthErrorCode", () => {
  it("переводит стабильные коды сервера", () => {
    expect(toAuthErrorCode(new ApiError(400, "challenge_invalid"))).toBe("invalidCode");
    expect(toAuthErrorCode(new ApiError(403, "invalid_credentials"))).toBe("invalidCredentials");
    expect(toAuthErrorCode(new ApiError(403, "authentication_required"))).toBe("unauthenticated");
  });

  it("лимит, сбой сервера и сети — свои коды", () => {
    expect(toAuthErrorCode(new ApiError(429, "rate_limited"))).toBe("tooManyRequests");
    expect(toAuthErrorCode(new ApiError(503, "database_unavailable"))).toBe("unavailable");
    expect(toAuthErrorCode(new ApiError(0, "network_failed"))).toBe("unavailable");
  });

  it("ошибки полей: контакт, пароль, прочее", () => {
    expect(
      toAuthErrorCode(
        new ApiError(422, "validation_failed", undefined, [
          { field: "login_contact", code: "invalid_value" },
        ]),
      ),
    ).toBe("invalidContact");
    expect(
      toAuthErrorCode(
        new ApiError(422, "validation_failed", undefined, [
          { field: "password", code: "invalid_value" },
        ]),
      ),
    ).toBe("weakPassword");
    expect(
      toAuthErrorCode(
        new ApiError(422, "validation_failed", undefined, [
          { field: "display_name", code: "required" },
        ]),
      ),
    ).toBe("validation");
  });

  it("неизвестное — unknown", () => {
    expect(toAuthErrorCode(new Error("x"))).toBe("unknown");
    expect(toAuthErrorCode(new ApiError(409, "conflict"))).toBe("unknown");
  });
});
