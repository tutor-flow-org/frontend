import { LocalTimeError } from "../dates/local-time-error";
import { testFetch } from "./test-fetch";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiContextEpoch,
  apiSessionInvalid,
  clearApiContext,
  describeError,
  api,
  readResponse,
  allPages,
} from "./client";

type Call = { url: string; init: RequestInit };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function problem(
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): Response {
  return new Response(
    JSON.stringify({ status, code, title: "Заголовок", detail: "Подробности", ...extra }),
    {
      status,
      headers: { "Content-Type": "application/problem+json; charset=utf-8", ...headers },
    },
  );
}

let calls: Call[];
let responses: Response[];

beforeEach(() => {
  clearApiContext();
  calls = [];
  responses = [];
  vi.stubGlobal(
    "fetch",
    testFetch(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const next = responses.shift();
      if (!next) throw new TypeError("network");
      return next;
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("request", () => {
  it("GET идёт без CSRF, с cookie того же origin", async () => {
    responses.push(json({ ok: true }));
    await readResponse(api.GET("/api/v1/me"));
    expect(calls[0]?.url).toBe("/api/v1/me");
    expect(calls[0]?.init.credentials).toBe("same-origin");
    expect(new Headers(calls[0]?.init.headers).has("X-CSRF-Token")).toBe(false);
  });

  it("перед изменяющим запросом получает CSRF и передаёт его в заголовке", async () => {
    responses.push(json({ csrf_token: "t1" }), json({ id: 1 }, 201));
    await readResponse(api.POST("/api/v1/groups", { body: { name: "x" } }));
    expect(calls[0]?.url).toBe("/api/v1/auth/csrf");
    const headers = new Headers(calls[1]?.init.headers);
    expect(headers.get("X-CSRF-Token")).toBe("t1");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.init.body).toBe(JSON.stringify({ name: "x" }));
  });

  it("запоминает CSRF из ответа входа и не запрашивает его повторно", async () => {
    responses.push(json({ account: {}, csrf_token: "t2" }), new Response(null, { status: 204 }));
    await readResponse(
      api.POST("/api/v1/auth/login", {
        body: {
          login_contact: { type: "email", value: "teacher@example.test" },
          password: "example",
        },
      }),
    );
    await readResponse(api.DELETE("/api/v1/auth/session"));
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe("/api/v1/auth/login");
    expect(new Headers(calls[0]?.init.headers).has("X-CSRF-Token")).toBe(false);
    expect(new Headers(calls[1]?.init.headers).get("X-CSRF-Token")).toBe("t2");
  });

  it("ответ 204 возвращает undefined", async () => {
    responses.push(json({ csrf_token: "t1" }), new Response(null, { status: 204 }));
    await expect(readResponse(api.DELETE("/api/v1/auth/session"))).resolves.toBeUndefined();
  });

  it("разбирает Problem Details: код, текст, поля и Retry-After", async () => {
    responses.push(
      problem(
        422,
        "validation_error",
        { errors: [{ location: ["body", "password"], code: "invalid_value" }, { bad: 1 }] },
        { "Retry-After": "30", "X-Request-ID": "r1" },
      ),
    );
    const error = await readResponse(api.GET("/api/v1/me")).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "validation_error",
      message: "Подробности",
      fields: [{ field: "password", code: "invalid_value" }],
      retryAfter: 30,
      requestId: "r1",
    });
  });

  it("при отказе сессии сбрасывает CSRF: следующий изменяющий запрос получит новый", async () => {
    responses.push(
      json({ csrf_token: "t1" }),
      problem(403, "authentication_required"),
      json({ csrf_token: "t3" }),
      json({}),
    );
    await readResponse(api.POST("/api/v1/groups", { body: { name: "x" } })).catch(() => undefined);
    await readResponse(api.POST("/api/v1/groups", { body: { name: "x" } }));
    expect(calls[2]?.url).toBe("/api/v1/auth/csrf");
    expect(new Headers(calls[3]?.init.headers).get("X-CSRF-Token")).toBe("t3");
  });

  it("ошибка без Problem Details и сетевой сбой дают понятный текст", async () => {
    responses.push(new Response("oops", { status: 502 }));
    const server = await readResponse(api.GET("/api/v1/me")).catch((caught: unknown) => caught);
    expect(server).toMatchObject({
      status: 502,
      code: "request_failed",
      message: "Сервис временно недоступен. Попробуйте позже.",
    });
    const network = await readResponse(api.GET("/api/v1/me")).catch((caught: unknown) => caught);
    expect(network).toMatchObject({ status: 0, code: "network_failed" });
    expect(describeError(new Error("x"))).toBe(
      "Не удалось связаться с TutorFlow. Попробуйте ещё раз.",
    );
  });
});

describe("requestAll", () => {
  it("проходит все страницы по курсору", async () => {
    responses.push(
      json({ items: [1, 2], next_after: "c1" }),
      json({ items: [3], next_after: null }),
    );
    await expect(
      allPages((query) =>
        readResponse(
          api.GET("/api/v1/students/cards", {
            params: { query: { ...query, include_archived: false } },
          }),
        ),
      ),
    ).resolves.toEqual([1, 2, 3]);
    expect(calls[0]?.url).toBe("/api/v1/students/cards?limit=100&include_archived=false");
    expect(calls[1]?.url).toBe(
      "/api/v1/students/cards?limit=100&after_id=c1&include_archived=false",
    );
  });
});

describe("актуальный контракт", () => {
  it("публичное preview не требует сессии, accept требует CSRF", async () => {
    responses.push(json({}), json({ csrf_token: "t" }), json({}, 201));
    await readResponse(api.POST("/api/v1/adult-invitations/preview", { body: { token: "tok" } }));
    await readResponse(api.POST("/api/v1/adult-invitations/accept", { body: { token: "tok" } }));
    expect(calls.map((call) => call.url)).toEqual([
      "/api/v1/adult-invitations/preview",
      "/api/v1/auth/csrf",
      "/api/v1/adult-invitations/accept",
    ]);
    expect(new Headers(calls[2]?.init.headers).get("X-CSRF-Token")).toBe("t");
  });

  it("передаёт бинарное тело без JSON и возвращает Blob при скачивании", async () => {
    responses.push(json({ csrf_token: "t" }), json({ id: "file" }, 201), new Response("data"));
    const body = new Blob(["data"]);
    await expect(
      readResponse(
        api.POST("/api/v1/assignment-files", {
          params: { query: { filename: "a.txt" } },
          body,
          bodySerializer: (value) => value,
          headers: { "Content-Type": "application/octet-stream" },
        }),
      ),
    ).resolves.toEqual({
      id: "file",
    });
    expect(await (calls[1]?.init.body as Blob).text()).toBe(await body.text());
    expect(new Headers(calls[1]?.init.headers).get("Content-Type")).toBe(
      "application/octet-stream",
    );
    expect(new Headers(calls[1]?.init.headers).get("X-CSRF-Token")).toBe("t");
    expect(
      await (
        await readResponse(
          api.GET("/api/v1/assignments/{assignment_id}/files/{file_id}", {
            params: { path: { assignment_id: "a", file_id: "file" } },
            parseAs: "blob",
          }),
        )
      ).text(),
    ).toBe("data");
  });

  it("следует за ID курсора и парой времени и ID", async () => {
    responses.push(json({ items: [1], next_after: "id" }), json({ items: [2], next_after: null }));
    await expect(
      allPages((query) => readResponse(api.GET("/api/v1/students/cards", { params: { query } }))),
    ).resolves.toEqual([1, 2]);
    expect(calls[1]?.url).toContain("after_id=id");
    responses.push(
      json({ items: [3], next_after: { starts_at: "2026-01-01T10:00:00Z", id: "id2" } }),
      json({ items: [4], next_after: null }),
    );
    await expect(
      allPages((query) =>
        readResponse(
          api.GET("/api/v1/lessons", {
            params: { query: { ...query, from: "2026-01-01", to: "2026-02-01" } },
          }),
        ),
      ),
    ).resolves.toEqual([3, 4]);
    const query = new URL(calls[3]?.url ?? "", "https://example.test").searchParams;
    expect(query.get("after_id")).toBe("id2");
    expect(query.get("after_start")).toBe("2026-01-01T10:00:00Z");
  });
});

describe("границы сессии и отмена", () => {
  it("один CSRF-запрос для одновременных команд", async () => {
    responses.push(json({ csrf_token: "shared" }), json({ id: "a" }), json({ id: "b" }));
    await Promise.all([
      readResponse(api.POST("/api/v1/groups", { body: { name: "a" } })),
      readResponse(api.POST("/api/v1/groups", { body: { name: "b" } })),
    ]);
    expect(calls.filter(({ url }) => url.endsWith("/auth/csrf"))).toHaveLength(1);
    expect(calls.slice(1).map(({ init }) => new Headers(init.headers).get("X-CSRF-Token"))).toEqual(
      ["shared", "shared"],
    );
  });

  it("не отдаёт запоздавший ответ от предыдущей сессии", async () => {
    let finish!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const previous = readResponse(api.GET("/api/v1/me"));
    clearApiContext();
    finish(json({ id: "old" }));
    await expect(previous).rejects.toMatchObject({ name: "AbortError" });
  });

  it("отменяет запрос до отправки и не продолжает страницы после отмены", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      readResponse(api.GET("/api/v1/me", { signal: controller.signal })),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(calls).toHaveLength(0);
    const pageController = new AbortController();
    const load = vi.fn(async () => {
      pageController.abort();
      return { items: [1], next_after: "next" };
    });
    await expect(allPages(load, pageController.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(load).toHaveBeenCalledTimes(1);
  });
});

it("публичное приглашение не теряется при параллельной проверке отсутствующей сессии", async () => {
  let finishPreview: (response: Response) => void = () => {
    throw new Error("preview not started");
  };
  vi.stubGlobal(
    "fetch",
    testFetch(async (url: string) => {
      if (url.endsWith("/preview"))
        return new Promise<Response>((resolve) => {
          finishPreview = resolve;
        });
      return problem(401, "authentication_required");
    }),
  );
  const preview = readResponse(
    api.POST("/api/v1/student-invitations/preview", { body: { token: "tok" } }),
  );
  await expect(readResponse(api.GET("/api/v1/me"))).rejects.toMatchObject({ status: 401 });
  finishPreview(json({ teacher_name: "Teacher" }));
  await expect(preview).resolves.toMatchObject({ teacher_name: "Teacher" });
});

it("объясняет недопустимое местное время, а не сетевую ошибку", () => {
  const error = new LocalTimeError();
  expect(describeError(error)).toBe(error.message);
});

it("останавливает циклический курсор страниц", async () => {
  responses.push(
    json({ items: [1], next_after: "a" }),
    json({ items: [2], next_after: "b" }),
    json({ items: [3], next_after: "a" }),
  );
  await expect(
    allPages((query) => readResponse(api.GET("/api/v1/students/cards", { params: { query } }))),
  ).rejects.toMatchObject({ code: "invalid_cursor" });
  expect(calls).toHaveLength(3);
});

it("публичная ошибка входа не уничтожает существующую сессию", async () => {
  const epoch = apiContextEpoch();
  responses.push(problem(401, "invalid_credentials"));
  await expect(
    readResponse(
      api.POST("/api/v1/auth/login", {
        body: {
          login_contact: { type: "email", value: "teacher@example.test" },
          password: "example",
        },
      }),
    ),
  ).rejects.toMatchObject({ code: "invalid_credentials" });
  expect(apiContextEpoch()).toBe(epoch);
  expect(apiSessionInvalid()).toBe(false);
});

it("отменённый публичный preview не возвращает данные прежнего токена", async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  const controller = new AbortController();
  const pending = readResponse(
    api.POST("/api/v1/student-invitations/preview", {
      body: { token: "old-token" },
      signal: controller.signal,
    }),
  );
  controller.abort();
  finish(json({ teacher_name: "Old" }));
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});
