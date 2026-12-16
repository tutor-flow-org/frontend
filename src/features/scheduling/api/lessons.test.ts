import { testFetch } from "../../../shared/api/test-fetch";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, clearApiContext } from "../../../shared/api/client";
import { lessonsApi, lessonsErrorCode, toScheduleLesson, type LiveLesson } from "./lessons";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const view = {
  id: "11111111-1111-4111-8111-111111111111",
  starts_at: "2026-11-23T10:00:00Z",
  duration_minutes: 60,
  title: "Квадратные уравнения",
  subject: null,
  private_notes: "Для преподавателя",
  cancellation_reason: null,
  cancelled: false,
  outcome: "unrecorded",
  series_id: null,
  version: 2,
  group: null,
  participants: [
    { card_id: "22222222-2222-4222-8222-222222222222", name: "Маша", attendance: "unmarked" },
  ],
};
let calls: { url: string; method: string; body: unknown }[];
let responses: Response[];
beforeEach(() => {
  clearApiContext();
  calls = [];
  responses = [];
  vi.stubGlobal(
    "fetch",
    testFetch(async (url: string, init: RequestInit) => {
      calls.push({
        url,
        method: init.method ?? "GET",
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });
      const response = responses.shift();
      if (!response) throw new Error(`Нет ответа для ${url}`);
      return response;
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("lessonsApi, текущий scheduling contract", () => {
  it("BR-061: загружает серверную очередь без результата с курсором и заданным окном", async () => {
    responses.push(
      json({ items: [view], next_after: view.id }),
      json({ items: [{ ...view, id: "second" }], next_after: null }),
    );
    const items = await lessonsApi.needsCompletion("2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z");
    expect(items.map((item) => item.id)).toEqual([view.id, "second"]);
    const urls = calls.map((call) => new URL(call.url, "http://test"));
    expect(urls[0]?.pathname).toBe("/api/v1/lessons/needs-completion");
    expect(urls[1]?.searchParams.get("after_id")).toBe(view.id);
    expect(
      urls.every(
        (url) =>
          url.searchParams.get("from") === "2026-11-01T00:00:00Z" &&
          url.searchParams.get("to") === "2026-12-01T00:00:00Z",
      ),
    ).toBe(true);
  });
  it("BR-037: не выдаёт сохранённую серию за неуспешную команду при отказе загрузки календаря", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json({ id: "series-1", conflicts: [] }, 201),
      json({ code: "unavailable" }, 503),
    );
    await expect(
      lessonsApi.createSeries({
        cardId: view.participants[0]!.card_id,
        firstLocalStart: "2026-11-23T10:00",
        timezone: "UTC",
        count: 26,
        durationMinutes: 60,
        title: "Серия",
        clientRequestId: "request",
      }),
    ).resolves.toMatchObject({ lessons: [], loadError: expect.any(String) });
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });
  it("BR-037: передаёт бессрочное правило и ограничивает первоначальную загрузку календаря", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json({ id: "series-1", conflicts: [] }, 201),
      json({ items: [{ ...view, series_id: "series-1" }], next_after: null }),
    );
    const result = await lessonsApi.createSeries({
      cardId: view.participants[0]!.card_id,
      firstLocalStart: "2026-11-23T10:00",
      timezone: "UTC",
      count: 8,
      durationMinutes: 60,
      title: "Серия",
      clientRequestId: "request",
      recurrence: { frequency: "monthly", interval: 2 },
    });
    expect((calls[1]?.body as { recurrence: unknown }).recurrence).toEqual({
      frequency: "monthly",
      interval: 2,
      starts_at: "2026-11-23T10:00:00Z",
      timezone: "UTC",
    });
    const query = new URL(calls[2]!.url, "https://test.local").searchParams;
    expect(Date.parse(query.get("to")!) - Date.parse(query.get("from")!)).toBeLessThanOrEqual(
      62 * 86400000,
    );
    expect(result.lessons.map((item) => item.id)).toEqual([view.id]);
  });
  it("BR-028: сохраняет состав занятия без постоянной группы и индивидуальные цены", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json(
        {
          ...view,
          participants: [
            ...view.participants,
            { card_id: "card-2", name: "Петя", attendance: "unmarked" },
          ],
        },
        201,
      ),
    );
    const lesson = await lessonsApi.create({
      cardId: "card-1",
      startsAt: view.starts_at,
      durationMinutes: 60,
      title: "Совместное занятие",
      clientRequestId: "request",
      participants: [
        { cardId: "card-1", price: "1500.00", profileId: "profile-1" },
        { cardId: "card-2", price: "900.00" },
      ],
    });
    expect(calls[1]?.body).toMatchObject({
      participants: [
        { card_id: "card-1", price: { amount: "1500.00" }, profile_id: "profile-1" },
        { card_id: "card-2", price: { amount: "900.00" } },
      ],
    });
    expect(toScheduleLesson(lesson, "UTC").type).toBe("group");
    expect(toScheduleLesson(lesson, "UTC").participantIds).toEqual([
      view.participants[0]!.card_id,
      "card-2",
    ]);
  });
  it("читает страницы по after_start/after_id и отображает урок в зоне профиля", async () => {
    const next = { starts_at: view.starts_at, id: view.id };
    const second = {
      ...view,
      id: "33333333-3333-4333-8333-333333333333",
      starts_at: "2026-11-24T10:00:00Z",
    };
    responses.push(
      json({ items: [view], next_after: next }),
      json({ items: [second], next_after: null }),
    );
    const from = "2026-11-22T17:00:00Z";
    const to = "2026-11-29T17:00:00Z";
    const lessons = await lessonsApi.list(from, to);
    expect(lessons.map((lesson) => lesson.id)).toEqual([view.id, second.id]);
    expect(calls).toHaveLength(2);
    for (const [index, call] of calls.entries()) {
      const url = new URL(call.url, "https://example.test");
      expect(url.pathname).toBe("/api/v1/lessons");
      expect(call.method).toBe("GET");
      expect(Object.fromEntries(url.searchParams)).toEqual({
        from,
        to,
        limit: "100",
        ...(index === 1 ? { after_start: view.starts_at, after_id: view.id } : {}),
      });
    }
    expect(toScheduleLesson(lessons[0] as LiveLesson, "Asia/Novosibirsk")).toMatchObject({
      id: view.id,
      studentId: view.participants[0]!.card_id,
      date: "2026-11-23",
      start: "17:00",
      status: "scheduled",
    });
  });

  it("создаёт урок для карточки без требования связанного аккаунта", async () => {
    responses.push(json({ csrf_token: "csrf" }), json(view, 201));
    const id = "33333333-3333-4333-8333-333333333333";
    await lessonsApi.create({
      cardId: view.participants[0]!.card_id,
      startsAt: view.starts_at,
      durationMinutes: 60,
      title: "Тема",
      clientRequestId: id,
    });
    expect(calls[1]).toMatchObject({ url: "/api/v1/lessons", method: "POST" });
    expect(calls[1]?.body).toEqual({
      starts_at: view.starts_at,
      duration_minutes: 60,
      title: "Тема",
      participants: [{ card_id: view.participants[0]!.card_id }],
      request_id: id,
    });
  });

  it("завершает занятие через outcome и явную посещаемость", async () => {
    responses.push(
      json({ csrf_token: "csrf" }),
      json({ ...view, outcome: "held", version: 3 }),
      json({ ...view, outcome: "not_held", version: 4 }),
    );
    const lesson = { id: view.id, cardId: view.participants[0]!.card_id, version: 2 } as LiveLesson;
    const completed = await lessonsApi.attendance(lesson, "completed");
    expect(completed).toMatchObject({ status: "completed", version: 3 });
    expect(await lessonsApi.attendance(completed, "no_show", "болел")).toMatchObject({
      status: "no_show",
      version: 4,
    });
    expect(calls.slice(1).map(({ url, method }) => ({ url, method }))).toEqual([
      { url: `/api/v1/lessons/${lesson.id}/completion`, method: "POST" },
      { url: `/api/v1/lessons/${lesson.id}/completion`, method: "POST" },
    ]);
    expect(calls[1]?.body).toEqual({
      expected_version: 2,
      outcome: "held",
      attendance: [{ card_id: lesson.cardId, attendance: "present" }],
    });
    expect(calls[2]?.body).toEqual({
      expected_version: 3,
      outcome: "not_held",
      attendance: [{ card_id: lesson.cardId, attendance: "absent" }],
      notes: "болел",
    });
  });

  it("сохраняет конфликтные ошибки сервера", () => {
    expect(lessonsErrorCode(new ApiError(409, "lesson_time_conflict"))).toBe("timeConflict");
    expect(lessonsErrorCode(new ApiError(409, "version_conflict"))).toBe("versionConflict");
    expect(lessonsErrorCode(new Error("x"))).toBe("unavailable");
  });
});
