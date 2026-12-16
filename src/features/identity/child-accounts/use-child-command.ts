import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  apiContextEpoch,
  apiSessionInvalid,
  describeError,
  subscribeApiContext,
} from "../../../shared/api/client";
import { useSessionCache } from "../../../shared/api/query";
import { keys } from "../../../shared/api/query-keys";
import type { ChildCredentials } from "./api";

type Result = {
  epoch: number;
  busy: boolean;
  error: string;
  notice: string;
  credentials: ChildCredentials | null;
};
const initial = (epoch: number): Result => ({
  epoch,
  busy: false,
  error: "",
  notice: "",
  credentials: null,
});

/** Credentials are deliberately local, never part of Query or persistent storage. */
export function useChildCommand() {
  const epoch = useSyncExternalStore(subscribeApiContext, apiContextEpoch);
  const cache = useSessionCache();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const pending = useRef<number | null>(null);
  const [result, setResult] = useState(() => initial(epoch));
  const state = result.epoch === epoch ? result : initial(epoch);
  const current = () => mounted.current && epoch === apiContextEpoch() && !apiSessionInvalid();
  async function run(operation: () => Promise<ChildCredentials | void>, notice: string) {
    if (!current() || pending.current === epoch) return false;
    pending.current = epoch;
    setResult({ ...initial(epoch), busy: true });
    let credentials: ChildCredentials | void;
    try {
      credentials = await operation();
    } catch (reason) {
      if (current()) setResult({ ...initial(epoch), error: describeError(reason) });
      if (pending.current === epoch) pending.current = null;
      return false;
    }
    if (!current()) {
      if (pending.current === epoch) pending.current = null;
      return false;
    }
    setResult({ ...initial(epoch), busy: true, notice, credentials: credentials ?? null });
    try {
      await cache.invalidate(keys.learner, keys.teacherCards);
    } catch {
      if (current())
        setResult((value) => ({
          ...value,
          notice: `${notice} Обновить данные не удалось. Повторите загрузку.`,
        }));
    } finally {
      if (current()) setResult((value) => ({ ...value, busy: false }));
      if (pending.current === epoch) pending.current = null;
    }
    return current();
  }

  return {
    ...state,
    run,
    clearCredentials: () => setResult((value) => ({ ...value, credentials: null })),
  };
}
export type ChildCommand = ReturnType<typeof useChildCommand>;
