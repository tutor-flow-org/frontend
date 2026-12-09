import { CloudSlash as PhCloudSlash } from "@phosphor-icons/react";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { apiSessionInvalid, subscribeApiContext } from "../../api/client";
import { routes } from "../../../config/routes";
import {
  authApi,
  AuthError,
  type Cabinets,
  type Profile,
} from "../../../features/identity/auth/api";
import { LOGIN_HASH } from "../../../features/identity/signup/ui/signup-start";
import { cabinet } from "../content/cabinet.ru";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { StatusPanel } from "../ui/status-panel";
import { SessionContext, type CabinetSession } from "./session-context";

const text = cabinet.session;

type State =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "noTeacher"; profile: Profile; cabinets: Cabinets }
  | { kind: "ready"; profile: Profile; cabinets: Cabinets };

const toLogin = () => window.location.assign(`${routes.home}${LOGIN_HASH}`);

async function logout() {
  try {
    await authApi.logout();
  } finally {
    window.location.assign(routes.home);
  }
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-screen place-items-center bg-background p-6">{children}</div>;
}

/**
 * Рабочая сборка: кабинет только с сессией и включённым кабинетом репетитора (WEB-1, IDN-15);
 * без сессии — на форму входа.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const invalid = useSyncExternalStore(subscribeApiContext, apiSessionInvalid);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [enabling, setEnabling] = useState(false);
  const [enableFailed, setEnableFailed] = useState(false);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const [profile, cabinets] = await Promise.all([authApi.profile(), authApi.cabinets()]);
      setState(
        cabinets.teacherEnabled
          ? { kind: "ready", profile, cabinets }
          : { kind: "noTeacher", profile, cabinets },
      );
    } catch (error) {
      if (error instanceof AuthError && error.code === "unauthenticated") toLogin();
      else setState({ kind: "failed" });
    }
  }, []);

  useEffect(() => {
    // Загрузка сессии — внешний источник; состояние выставляется после ответа сервера.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (invalid) toLogin();
  }, [invalid]);

  if (invalid || state.kind === "loading") {
    return (
      <Centered>
        <StatusPanel tone="loading" title={text.loading} />
      </Centered>
    );
  }
  if (state.kind === "failed") {
    return (
      <Centered>
        <StatusPanel
          tone="error"
          icon={<PhCloudSlash size={28} />}
          title={text.failed}
          action={<Button onClick={() => void load()}>{text.retry}</Button>}
        />
      </Centered>
    );
  }
  if (state.kind === "noTeacher") {
    const enable = async () => {
      setEnabling(true);
      setEnableFailed(false);
      try {
        await authApi.enableTeacherCabinet();
        setState({
          kind: "ready",
          profile: state.profile,
          cabinets: { ...state.cabinets, teacherEnabled: true },
        });
      } catch (error) {
        if (error instanceof AuthError && error.code === "unauthenticated") toLogin();
        else setEnableFailed(true);
      } finally {
        setEnabling(false);
      }
    };
    return (
      <Centered>
        <EmptyState
          title={text.enableTitle}
          text={text.enableText}
          action={
            <div className="grid gap-2">
              {enableFailed && (
                <p role="alert" className="text-sm text-destructive">
                  Не удалось включить кабинет. Проверьте доступ к роли репетитора.
                </p>
              )}
              <Button variant="primary" loading={enabling} onClick={() => void enable()}>
                {text.enable}
              </Button>
              {state.cabinets.studentAvailable && (
                <Button onClick={() => window.location.assign(routes.studentCabinet)}>
                  Кабинет ученика
                </Button>
              )}
              {state.cabinets.parentAvailable && (
                <Button onClick={() => window.location.assign(routes.parentCabinet)}>
                  Кабинет взрослого
                </Button>
              )}
              <Button onClick={() => void logout()}>{cabinet.shell.logout}</Button>
            </div>
          }
        />
      </Centered>
    );
  }

  const session: CabinetSession = {
    demo: false,
    displayName: state.profile.displayName || "Репетитор",
    timezone: state.profile.timezone,
    cabinets: state.cabinets,
    logout: () => void logout(),
    updateProfile: (profile) =>
      setState((current) => (current.kind === "ready" ? { ...current, profile } : current)),
  };
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
