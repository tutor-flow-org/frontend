import { testFetch } from "../../shared/api/test-fetch";
import { afterEach, describe, expect, it, vi } from "vitest";
import { familyState, listOwnLessons, mondayOf } from "./learner-schedule";

afterEach(() => vi.unstubAllGlobals());

describe("расписание ученика и взрослого", () => {
  it("неделя начинается с понедельника", () => {
    expect(mondayOf("2026-11-19")).toBe("2026-11-16");
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
  });
  it("окончание по времени не означает проведение", () => {
    const lesson = {
      id: "l1",
      card_id: "c1",
      title: null,
      subject: null,
      starts_at: "2026-11-16T10:00:00Z",
      duration_minutes: 60,
      outcome: "unrecorded",
      cancelled: false,
      participation_cancelled: false,
    } as const;
    expect(familyState(lesson, Date.parse("2026-11-16T12:00:00Z"))).toBe("Отметки пока нет");
    expect(familyState(lesson, Date.parse("2026-11-16T10:30:00Z"))).toBe("Запланирован");
    expect(familyState({ ...lesson, outcome: "not_held" }, 0)).toBe("Не проведён");
    expect(familyState({ ...lesson, participation_cancelled: true }, 0)).toBe("Отменён");
  });
  it("использует собственные маршруты карточек и календарный курсор", async () => {
    const calls: string[] = [];
    const from = "2026-11-16T00:00:00Z";
    const to = "2026-11-23T00:00:00Z";
    const early = { id: "l2", card_id: "c2", starts_at: "2026-11-16T09:00:00Z" };
    const middle = { id: "l1", card_id: "c1", starts_at: "2026-11-16T10:00:00Z" };
    const late = { id: "l3", card_id: "c1", starts_at: "2026-11-17T10:00:00Z" };
    vi.stubGlobal(
      "fetch",
      testFetch(async (url: string, init) => {
        calls.push(url);
        const { pathname, searchParams } = new URL(url, "https://tutorflow.test");
        expect(init.method).toBe("GET");
        const common = { limit: "100", from, to };
        if (pathname === "/api/v1/me/students/c2/lessons") {
          expect([...searchParams].sort()).toEqual(Object.entries(common).sort());
          return Response.json({ items: [early], next_after: null });
        }
        expect(pathname).toBe("/api/v1/me/students/c1/lessons");
        if (!searchParams.has("after_id")) {
          expect([...searchParams].sort()).toEqual(Object.entries(common).sort());
          return Response.json({
            items: [middle],
            next_after: { starts_at: middle.starts_at, id: middle.id },
          });
        }
        expect([...searchParams].sort()).toEqual(
          Object.entries({
            ...common,
            after_start: middle.starts_at,
            after_id: middle.id,
          }).sort(),
        );
        return Response.json({ items: [late], next_after: null });
      }),
    );
    expect(await listOwnLessons("parent", ["c1", "c2"], from, to)).toEqual([early, middle, late]);
    expect(calls).toHaveLength(3);
  });
});
