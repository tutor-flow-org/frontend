import { useEffect, useRef } from "react";
import { routes } from "../../../config/routes";
import { authApi } from "../../../features/identity/auth/api";
import { LOGIN_HASH } from "../../../features/identity/signup/ui/signup-start";
import { apiSessionInvalid } from "../../api/client";
import { useNotifier } from "../ui/notifications";

export const toLogin = () => window.location.assign(`${routes.home}${LOGIN_HASH}`);

export function useSessionNavigation(needsLogin: boolean) {
  const leaving = useRef(false);
  const { notify } = useNotifier();

  useEffect(() => {
    // При явном выходе кэш сессии очищается до завершения logout.
    if (needsLogin && !leaving.current) toLogin();
  }, [needsLogin]);

  return async function logout() {
    if (leaving.current) return;
    leaving.current = true;
    try {
      await authApi.logout();
    } catch {
      if (apiSessionInvalid()) return toLogin();
      leaving.current = false;
      notify("Не удалось выйти из кабинета. Повторите попытку.");
      return;
    }
    window.location.assign(routes.home);
  };
}
