import { CloudSlash as PhCloudSlash } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { useSessionCache } from "../../api/query";
import { keys } from "../../api/query-keys";
import { useAccount } from "../../../features/identity/auth/use-account";
import { routes } from "../../../config/routes";
import { authApi, AuthError } from "../../../features/identity/auth/api";
import { LOGIN_HASH } from "../../../features/identity/signup/ui/signup-start";
import { cabinet } from "../content/cabinet.ru";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { StatusPanel } from "../ui/status-panel";
import { SessionContext, type CabinetSession } from "./session-context";

const text = cabinet.session;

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
  const { state, reload } = useAccount();
  const cache = useSessionCache();
  const [enabling, setEnabling] = useState(false);
  const [enableFailed, setEnableFailed] = useState(false);

  useEffect(() => {
    if (state.kind === "anonymous") toLogin();
  }, [state.kind]);

  if (state.kind === "anonymous" || state.kind === "loading") {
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
          action={<Button onClick={() => void reload()}>{text.retry}</Button>}
        />
      </Centered>
    );
  }
  const { profile, cabinets } = state.account;
  if (!cabinets.teacherEnabled) {
    const enable = async () => {
      setEnabling(true);
      setEnableFailed(false);
      try {
        await authApi.enableTeacherCabinet();
        await cache.invalidate(keys.account);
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
              {cabinets.studentAvailable && (
                <Button onClick={() => window.location.assign(routes.studentCabinet)}>
                  Кабинет ученика
                </Button>
              )}
              {cabinets.parentAvailable && (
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
    displayName: profile.displayName || "Репетитор",
    timezone: profile.timezone,
    cabinets: cabinets,
    logout: () => void logout(),
  };
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
