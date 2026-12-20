import { useMemo, useSyncExternalStore } from "react";
import { QueryClient, useQueries, useQuery, type QueryKey } from "@tanstack/react-query";
import { apiContextEpoch, apiSessionInvalid, subscribeApiContext } from "./client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

// Never keep cached data from a previous cookie session.
subscribeApiContext(() => {
  void queryClient.cancelQueries();
  queryClient.clear();
});

export function sessionKey(epoch: number, key: QueryKey) {
  return ["session", epoch, ...key] as const;
}

function assertSession(epoch: number) {
  if (epoch !== apiContextEpoch() || apiSessionInvalid())
    throw new DOMException("Session changed", "AbortError");
}

function options<T>(epoch: number, key: QueryKey, load: (signal: AbortSignal) => Promise<T>) {
  return {
    queryKey: sessionKey(epoch, key),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      assertSession(epoch);
      const data = await load(signal);
      signal.throwIfAborted();
      assertSession(epoch);
      return data;
    },
  };
}

export function useSessionQuery<T>(
  key: QueryKey,
  load: (signal: AbortSignal) => Promise<T>,
  enabled = true,
) {
  const epoch = useSyncExternalStore(subscribeApiContext, apiContextEpoch);
  return useQuery({
    ...options(epoch, key, load),
    enabled: enabled && !apiSessionInvalid(),
  });
}

export function useSessionQueries<T>(
  queries: { key: QueryKey; load: (signal: AbortSignal) => Promise<T>; staleTime?: number }[],
) {
  const epoch = useSyncExternalStore(subscribeApiContext, apiContextEpoch);
  return useQueries({
    queries: queries.map(({ key, load, staleTime = 0 }) => ({
      staleTime,
      ...options(epoch, key, load),
      enabled: !apiSessionInvalid(),
    })),
  });
}

/** Bound to the epoch at the start of the command; late callbacks cannot populate a new session. */
export function sessionCache(epoch = apiContextEpoch()) {
  const current = () => epoch === apiContextEpoch() && !apiSessionInvalid();
  return {
    async invalidate(...prefixes: QueryKey[]) {
      if (!current()) return;
      const filters = prefixes.map((key) => ({ queryKey: sessionKey(epoch, key) }));
      // Cancel even initial reads; a response started before a write is not authoritative.
      await Promise.all(filters.map((filter) => queryClient.cancelQueries(filter)));
      if (current())
        await Promise.all(filters.map((filter) => queryClient.invalidateQueries(filter)));
    },
    async set<T>(key: QueryKey, data: T | ((previous: T | undefined) => T | undefined)) {
      if (!current()) return;
      await queryClient.cancelQueries({ queryKey: sessionKey(epoch, key), exact: true });
      if (current()) queryClient.setQueryData<T>(sessionKey(epoch, key), data);
    },
    fetch<T>(key: QueryKey, load: (signal: AbortSignal) => Promise<T>) {
      assertSession(epoch);
      return queryClient.fetchQuery(options(epoch, key, load));
    },
  };
}

export function useSessionCache() {
  const epoch = useSyncExternalStore(subscribeApiContext, apiContextEpoch);
  return useMemo(() => sessionCache(epoch), [epoch]);
}
