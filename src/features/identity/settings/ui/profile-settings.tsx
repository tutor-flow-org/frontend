import { useState, type FormEvent, type ReactNode } from "react";
import { authApi } from "../../auth/api";
import { describeError } from "../../../../shared/api/client";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { Button } from "../../../../shared/cabinet/ui/button";
const field = "grid gap-2 text-sm font-bold";
const input = "w-full rounded-xl border bg-card px-3 py-2 text-sm";
export function ProfileSettings({
  children,
  teacher = false,
}: {
  children?: ReactNode;
  teacher?: boolean;
}) {
  const cache = useSessionCache();
  const profileQuery = useSessionQuery(keys.profile, authApi.profile);
  const profile = profileQuery.data;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState("");
  const [status, setStatus] = useState("");
  const error = commandError || (profileQuery.isError ? "Не удалось загрузить профиль." : "");
  const load = () => profileQuery.refetch();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const name = String(fields.get("name")).trim();
      const timezone = String(fields.get("timezone"));
      const change = {
        ...(name !== profile?.displayName ? { displayName: name } : {}),
        ...(timezone !== profile?.timezone ? { timezone } : {}),
      };
      const next = await authApi.updateProfile(change);
      await cache.set(keys.profile, next);
      setEditing(false);
      setStatus("Профиль сохранён.");
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  const zones = [
    ...new Set(["UTC", profile?.timezone ?? "UTC", ...Intl.supportedValuesOf("timeZone")]),
  ];
  return (
    <section
      className={teacher ? "grid min-w-0 max-w-3xl gap-5" : "mx-auto grid max-w-2xl gap-5 p-5"}
    >
      <h1 className={teacher ? "text-3xl font-black" : "text-2xl font-black"}>Настройки профиля</h1>
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {!profile ? (
        <Button onClick={() => void load()}>Загрузить профиль</Button>
      ) : (
        <div className="grid gap-4 rounded-3xl border bg-card p-5">
          {editing ? (
            <form onSubmit={(event) => void save(event)} className="grid gap-4">
              <fieldset disabled={busy} className="m-0 grid min-w-0 gap-4 border-0 p-0">
                <label className={field}>
                  Отображаемое имя
                  <input
                    name="name"
                    className={input}
                    maxLength={120}
                    defaultValue={profile.displayName}
                  />
                </label>
                <label className={field}>
                  Часовой пояс
                  <select name="timezone" className={input} defaultValue={profile.timezone}>
                    {zones.map((zone) => (
                      <option key={zone}>{zone}</option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" disabled={busy}>
                    Сохранить профиль
                  </Button>
                  <Button type="button" onClick={() => setEditing(false)}>
                    Отмена
                  </Button>
                </div>
              </fieldset>
            </form>
          ) : (
            <>
              <h2 className="text-xl font-bold">{profile.displayName || "Имя не указано"}</h2>
              <p>{profile.timezone}</p>
              <Button onClick={() => setEditing(true)}>Настроить профиль</Button>
            </>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
