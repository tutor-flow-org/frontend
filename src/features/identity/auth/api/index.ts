import { httpAuthApi } from "./http";
import { createMockAuthApi } from "../../../../demo/auth/mock";
import type { AuthApi } from "./types";

// Демо-сборка (VITE_DEMO=1) работает на заглушке; рабочая — на API (INF-7.2).
export const authApi: AuthApi =
  import.meta.env.VITE_DEMO === "1" &&
  !(import.meta.env.DEV && import.meta.env.VITE_API_PREVIEW === "1")
    ? createMockAuthApi()
    : httpAuthApi;

export { AuthError } from "./types";
export type {
  AuthApi,
  AuthErrorCode,
  Cabinets,
  Contact,
  ContactType,
  LoginContact,
  InvitationKind,
  AccountRole,
  Profile,
} from "./types";
