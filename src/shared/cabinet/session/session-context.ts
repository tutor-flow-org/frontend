import { createContext, useContext } from "react";
import type { Cabinets } from "../../../features/identity/auth/api";

import type { Person } from "../model/types";

export type CabinetSession = {
  /** Демо-сборка: тестовые данные, без сервера (VITE_DEMO=1). */
  demo: boolean;
  demoPerson?: Person;
  displayName: string;
  timezone: string;
  cabinets?: Cabinets;
  logout: () => void;
  updateProfile?: (profile: { displayName: string; timezone: string }) => void;
};

export const SessionContext = createContext<CabinetSession | null>(null);

export function useSession(): CabinetSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession вне SessionGate");
  return session;
}
