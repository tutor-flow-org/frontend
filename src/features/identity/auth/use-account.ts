import { apiSessionInvalid } from "../../../shared/api/client";
import { sessionCache, useSessionQuery } from "../../../shared/api/query";
import { keys } from "../../../shared/api/query-keys";
import { readAccount, cabinetsOf } from "./api/http";
import { authApi, AuthError, type Cabinets, type Profile } from "./api";

export type Account = { profile: Profile; cabinets: Cabinets };
export type AccountState =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "failed" }
  | { kind: "ready"; account: Account };

export function useAccountIdentity() {
  return useSessionQuery(keys.accountIdentity, readAccount);
}

export function useAccount() {
  const profile = useSessionQuery(keys.profile, authApi.profile);
  const account = useAccountIdentity();
  const error = profile.error ?? account.error;
  const state: AccountState =
    apiSessionInvalid() || (error instanceof AuthError && error.code === "unauthenticated")
      ? { kind: "anonymous" }
      : error
        ? { kind: "failed" }
        : profile.data && account.data
          ? {
              kind: "ready",
              account: { profile: profile.data, cabinets: cabinetsOf(account.data) },
            }
          : { kind: "loading" };
  // Login can change the epoch while the invitation page is still mounted.
  const reload = () => sessionCache().invalidate(keys.account, keys.learner);
  return { state, reload };
}
