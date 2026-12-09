import { afterEach, describe, expect, it } from "vitest";
import { apiContextEpoch, clearApiContext } from "./client";
import { queryClient } from "./query";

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

  it("does not automatically retry reads or mutations", () => {
    expect(queryClient.getDefaultOptions().queries?.retry).toBe(false);
    expect(queryClient.getDefaultOptions().mutations?.retry).toBe(false);
  });
});
