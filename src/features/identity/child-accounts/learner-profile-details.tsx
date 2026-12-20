import { useState, type FormEvent } from "react";
import { apiContextEpoch, clearApiContext, describeError } from "../../../shared/api/client";
import { CabinetDetails } from "../../../shared/cabinet/cabinet-details";
import { Button } from "../../../shared/cabinet/ui/button";
import { routes } from "../../../config/routes";
import { LOGIN_HASH } from "../signup/ui/signup-start";
import { useAccountIdentity } from "../auth/use-account";
import { ProfileSettings } from "../settings/ui/profile-settings";
import { childAccountsApi } from "./api";

function ChildPasswordSettings() {
  const identity = useAccountIdentity();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (identity.data?.login_contact.type !== "child") return null;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password.length < 15 || password.length > 128 || password !== repeat) {
      setError("Укажите одинаковый пароль от 15 до 128 символов в обоих полях.");
      return;
    }
    const epoch = apiContextEpoch();
    setBusy(true);
    setError("");
    try {
      await childAccountsApi.changePassword(password);
      if (epoch !== apiContextEpoch()) return;
      setPassword("");
      setRepeat("");
      clearApiContext(true);
      window.location.assign(`${routes.home}${LOGIN_HASH}`);
    } catch (reason) {
      if (epoch === apiContextEpoch()) setError(describeError(reason));
    } finally {
      if (epoch === apiContextEpoch()) setBusy(false);
    }
  }
  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4"
      onSubmit={(event) => void save(event)}
    >
      <h2 className="m-0 text-lg font-bold">Пароль детского входа</h2>
      <p className="m-0 text-sm text-muted-foreground">
        Самостоятельная смена доступна после прекращения управления взрослым. После смены все сессии
        завершатся — войдите с новым паролем.
      </p>
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {error}
        </p>
      )}
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
        <label className="grid gap-1 text-sm font-bold">
          Новый пароль
          <input
            className="min-w-0 rounded-xl border bg-card p-2"
            type="password"
            autoComplete="new-password"
            required
            minLength={15}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          Повторите пароль
          <input
            className="min-w-0 rounded-xl border bg-card p-2"
            type="password"
            autoComplete="new-password"
            required
            minLength={15}
            maxLength={128}
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          />
        </label>
        <Button
          className="h-auto min-h-9 max-w-full whitespace-normal"
          type="submit"
          variant="primary"
          loading={busy}
        >
          Изменить пароль и войти заново
        </Button>
      </fieldset>
    </form>
  );
}
export function LearnerProfileDetails({ expanded = false }: { expanded?: boolean } = {}) {
  return (
    <CabinetDetails
      initiallyOpen={expanded}
      title={expanded ? "Профиль и вход" : "Подробнее: профиль и вход"}
    >
      <ProfileSettings>
        <ChildPasswordSettings />
      </ProfileSettings>
    </CabinetDetails>
  );
}
