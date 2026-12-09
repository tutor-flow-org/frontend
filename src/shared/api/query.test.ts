import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiContextEpoch, clearApiContext } from "./client";
import { QueryObserver } from "@tanstack/react-query";
import { keys } from "./query-keys";
import { queryClient, sessionCache, sessionKey } from "./query";

beforeEach(() => clearApiContext());
afterEach(() => queryClient.clear());

describe("session query cache", () => {
  it("removes account data and cancels in-flight reads on context change", async () => {
    const key = ["session", apiContextEpoch(), "teacher", "students"];
    queryClient.setQueryData(key, ["private-card"]);
    let aborted = false;
    const pending = queryClient.fetchQuery({
      queryKey: [...key, "pending"],
      queryFn: ({ signal }) =>
        new Promise<string>((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
            resolve("late-private-result");
          });
        }),
    });
    const settled = pending.catch(() => undefined);
    clearApiContext();
    await settled;
    expect(aborted).toBe(true);
    expect(queryClient.getQueryData(key)).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  it("не повторяет неуспешный запрос автоматически", async () => {
    const load = vi.fn(async () => {
      throw new Error("network");
    });
    await expect(sessionCache().fetch(keys.profile, load)).rejects.toThrow("network");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("два потребителя карточек получают один запрос и одинаковый результат", async () => {
    const load = vi.fn(async () => ["card"]);
    const cache = sessionCache();
    const [a, b] = await Promise.all([
      cache.fetch(keys.teacherCards, load),
      cache.fetch(keys.teacherCards, load),
    ]);
    expect(a).toEqual(["card"]);
    expect(b).toEqual(a);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("после команды отменяет незавершённое чтение и обновляет все активные окна расписания", async () => {
    const cache = sessionCache();
    const epoch = apiContextEpoch();
    const week = keys.lessons("2026-01-01", "2026-01-08");
    const month = keys.lessons("2026-01-01", "2026-02-01");
    let finish!: (value: string[]) => void;
    let signal: AbortSignal | undefined;
    const weekLoad = vi
      .fn()
      .mockImplementationOnce(({ signal: current }: { signal: AbortSignal }) => {
        signal = current;
        return new Promise<string[]>((resolve) => {
          finish = resolve;
        });
      })
      .mockResolvedValue(["updated-week"]);
    const monthLoad = vi.fn().mockResolvedValue(["updated-month"]);
    const weekObserver = new QueryObserver(queryClient, {
      queryKey: sessionKey(epoch, week),
      queryFn: weekLoad,
    });
    const monthObserver = new QueryObserver(queryClient, {
      queryKey: sessionKey(epoch, month),
      queryFn: monthLoad,
    });
    const unsubscribeWeek = weekObserver.subscribe(() => {});
    const unsubscribeMonth = monthObserver.subscribe(() => {});
    try {
      await cache.set(keys.teacherCards, ["unchanged-card"]);
      await cache.invalidate(keys.schedule);
      finish(["old-week"]);
      expect(signal?.aborted).toBe(true);
      expect(weekObserver.getCurrentResult().data).toEqual(["updated-week"]);
      expect(monthObserver.getCurrentResult().data).toEqual(["updated-month"]);
      expect(queryClient.getQueryData(sessionKey(epoch, keys.teacherCards))).toEqual([
        "unchanged-card",
      ]);
    } finally {
      unsubscribeWeek();
      unsubscribeMonth();
    }
  });

  it("поздняя команда старого аккаунта не записывает данные и не обновляет новый аккаунт", async () => {
    const previous = sessionCache();
    clearApiContext();
    const key = sessionKey(apiContextEpoch(), keys.profile);
    const load = vi.fn().mockResolvedValue("new-account");
    const observer = new QueryObserver(queryClient, { queryKey: key, queryFn: load });
    const unsubscribe = observer.subscribe(() => {});
    try {
      await observer.refetch();
      await previous.set(keys.profile, "old-account");
      await previous.invalidate(keys.account);
      expect(load).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData(key)).toBe("new-account");
      expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
      expect(() => previous.fetch(keys.profile, load)).toThrow("Session changed");
    } finally {
      unsubscribe();
    }
  });

  it("разделяет роли, карточки и фильтры, но не порядок множества карточек", async () => {
    const cache = sessionCache();
    const read = async (value: string) => value;
    const student = keys.ownLessons("student", ["a", "b"], "from", "to");
    const parent = keys.ownLessons("parent", ["a", "b"], "from", "to");
    const shifted = keys.ownLessons("student", ["b"], "from", "to");
    await Promise.all([
      cache.fetch(student, () => read("student")),
      cache.fetch(parent, () => read("parent")),
      cache.fetch(shifted, () => read("shifted")),
      cache.fetch(keys.materialList("one", "a"), () => read("one-a")),
      cache.fetch(keys.materialList("one", "b"), () => read("one-b")),
    ]);
    const get = (key: readonly unknown[]) =>
      queryClient.getQueryData(sessionKey(apiContextEpoch(), key));
    expect(get(keys.ownLessons("student", ["b", "a"], "from", "to"))).toBe("student");
    expect(get(parent)).toBe("parent");
    expect(get(shifted)).toBe("shifted");
    expect(get(keys.materialList("one", "a"))).toBe("one-a");
    expect(get(keys.materialList("one", "b"))).toBe("one-b");
  });
});
