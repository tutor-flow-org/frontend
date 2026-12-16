import { useState } from "react";
import { studentsApi, type TeacherCard } from "../../api/students";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";

export function SchedulingResponsibility({ card }: { card: TeacherCard }) {
  const cache = useSessionCache();
  const query = useSessionQuery(keys.cardResponsibility(card.id), (signal) =>
    studentsApi.schedulingResponsibility(card.id, signal),
  );
  const adults = useSessionQuery(keys.cardParents(card.id), async (signal) => {
    const [access, invitations] = await Promise.all([
      studentsApi.parentAccess(card.id, signal),
      studentsApi.adultInvitations(card.id, signal),
    ]);
    return { access, invitations };
  });
  const account = useSessionQuery(
    keys.cardConnection(card.id),
    (signal) => studentsApi.account(card.id, signal),
    card.hasStudentAccount,
  );
  const [selected, setSelected] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const choices = [
    ...(account.data
      ? [
          {
            id: account.data.account_id,
            label: `${account.data.display_name || card.name} · ученик`,
          },
        ]
      : []),
    ...(adults.data?.access ?? []).map((adult) => ({
      id: adult.id,
      label: `${adult.parentName || "Взрослый"} · взрослый`,
    })),
  ];
  const queryError = query.error ?? adults.error ?? (card.hasStudentAccount ? account.error : null);
  const loaded = query.data && adults.data && (!card.hasStudentAccount || account.data);
  const current =
    choices.find((item) => item.id === query.data?.account_id)?.label ??
    (query.data?.account_id ? "Подключённый участник" : "Не назначен");
  const save = async () => {
    if (busy || !choices.some((item) => item.id === selected)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await studentsApi.assignScheduling(card.id, selected);
      await cache.set(keys.cardResponsibility(card.id), result);
      await cache.invalidate(keys.learner, keys.schedule);
      setConfirm(false);
      setSelected("");
      setMessage("Ответственный за расписание изменён.");
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="grid gap-3" aria-label="Ответственный за расписание">
      <h3 className="font-bold">Кто согласовывает расписание</h3>
      {!loaded && !queryError && <p role="status">Загружаем полномочия…</p>}
      {query.data && <p>Сейчас: {current}</p>}
      <p className="text-sm text-muted-foreground">
        Выбранный ученик или взрослый сможет отвечать на предложения и управлять записью в пределах
        своих прав.
      </p>
      {(queryError || error) && (
        <div role="alert">
          <p>{error || describeError(queryError)}</p>
          <Button
            disabled={busy}
            onClick={() => {
              void query.refetch();
              void adults.refetch();
              if (card.hasStudentAccount) void account.refetch();
            }}
          >
            Обновить полномочия
          </Button>
        </div>
      )}
      {query.data && loaded && !queryError && (
        <>
          <label className="grid gap-1 text-sm font-bold">
            Новый ответственный
            <select
              className="min-w-0 w-full rounded-xl border bg-card p-2"
              value={selected}
              disabled={busy || card.status !== "active"}
              onChange={(event) => {
                setSelected(event.target.value);
                setConfirm(false);
              }}
            >
              <option value="">Выберите участника</option>
              {choices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {!choices.length && <p>Сначала подключите ученика или взрослого по приглашению.</p>}
          {confirm ? (
            <div className="grid gap-2 rounded-xl border p-3">
              <p>Передать согласование расписания выбранному участнику?</p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => void save()}>
                  Подтвердить передачу
                </Button>
                <Button disabled={busy} onClick={() => setConfirm(false)}>
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button
                disabled={
                  !selected || selected === query.data.account_id || card.status !== "active"
                }
                onClick={() => setConfirm(true)}
              >
                Изменить ответственного
              </Button>
            </div>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
