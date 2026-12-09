import { useSyncExternalStore } from "react";
import { QueryClient, useQuery, type QueryKey } from "@tanstack/react-query";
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

export function useSessionQuery<T>(key: QueryKey, load: (signal: AbortSignal) => Promise<T>) {
  // An authentication failure must not trigger an endless sequence of new queries.
  const epoch = useSyncExternalStore(subscribeApiContext, apiContextEpoch);
  return useQuery({
    queryKey: ["session", epoch, ...key],
    enabled: !apiSessionInvalid(),
    queryFn: ({ signal }) => load(signal),
  });
}
