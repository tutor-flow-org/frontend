import { SchedulingResponsibility } from "./scheduling-responsibility";
import { CabinetDetails } from "../../../../shared/cabinet/cabinet-details";
import { useState } from "react";
import {
  studentsApi,
  studentsErrorCode,
  type TeacherCard,
  type CabinetRole,
  type IssuedInvitation,
} from "../../api/students";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import { StudentEmpty, StudentSection } from "../student-section";
import { LinkField } from "./link-field";
import { formatInstant } from "../../../../shared/dates/instant";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { useSession } from "../../../../shared/cabinet/session/session-context";

const text = cabinet.teacher.live;
const parents = text.sheet.parents;

export function ParentsSection({ card }: { card: TeacherCard }) {
  const { notify } = useNotifier();
  const { timezone } = useSession();
  const cache = useSessionCache();
  const query = useSessionQuery(keys.cardParents(card.id), async (signal) => {
    const [access, invitations] = await Promise.all([
      studentsApi.parentAccess(card.id, signal),
      studentsApi.adultInvitations(card.id, signal),
    ]);
    return { access, invitations };
  });
  const data = query.data;
  const failed = query.isError;
  const [studentLink, setStudentLink] = useState<IssuedInvitation | null>(null);
  const [adultLinks, setAdultLinks] = useState<IssuedInvitation[]>([]);
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState("");
  const [commandError, setCommandError] = useState("");
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const account = useSessionQuery(
    keys.cardConnection(card.id),
    (signal) => studentsApi.account(card.id, signal),
    card.hasStudentAccount,
  );

  const load = () =>
    cache.invalidate(
      keys.cardParents(card.id),
      keys.cardResponsibility(card.id),
      keys.cardConnection(card.id),
      keys.learner,
    );
  const run = async (operation: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(true);
    setCommandError("");
    try {
      await operation();
      if (done) notify(done);
      await load();
    } catch (error) {
      setCommandError(text.errors[studentsErrorCode(error)]);
    } finally {
      setBusy(false);
    }
  };

  const invite = (role: CabinetRole) =>
    run(async () => {
      const result = await studentsApi.invite(card.id, role, welcome);
      if (role === "student") setStudentLink(result);
      else setAdultLinks((links) => [...links, result]);
    });

  return (
    <StudentSection title={parents.connectionsTitle}>
      <CabinetDetails title="Подробнее: ответственный за расписание">
        <SchedulingResponsibility card={card} />
      </CabinetDetails>
      {card.hasStudentAccount && (
        <section
          className="grid gap-3 rounded-xl border bg-secondary/40 p-3.5"
          aria-label="Аккаунт ученика"
        >
          <h4 className="m-0 font-bold">Аккаунт ученика</h4>
          {account.isPending ? (
            <p role="status">Загрузка аккаунта…</p>
          ) : account.isError ? (
            <p role="alert">
              Не удалось загрузить сведения об аккаунте.{" "}
              <Button disabled={busy || account.isFetching} onClick={() => void account.refetch()}>
                Повторить
              </Button>
            </p>
          ) : (
            <p className="m-0 break-words">{account.data.display_name || "Ученик подключён"}</p>
          )}
          {confirmDisconnect ? (
            <div className="grid gap-2">
              <p className="m-0 text-sm">
                Отключить доступ ученика к этой карточке? Карточка, заметки и аккаунт сохранятся.
                Для повторного подключения потребуется новое приглашение.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await studentsApi.disconnectStudent(card.id);
                      setConfirmDisconnect(false);
                      setStudentLink(null);
                      await cache.invalidate(
                        keys.teacherCards,
                        keys.learner,
                        keys.schedule,
                        keys.groups,
                      );
                    }, "Аккаунт ученика отключён")
                  }
                >
                  Подтвердить отключение
                </Button>
                <Button disabled={busy} onClick={() => setConfirmDisconnect(false)}>
                  Назад
                </Button>
              </div>
            </div>
          ) : (
            <span>
              <Button disabled={busy} onClick={() => setConfirmDisconnect(true)}>
                Отключить аккаунт
              </Button>
            </span>
          )}
        </section>
      )}
      {failed ? (
        <p role="alert">
          {text.failed} <Button onClick={() => void load()}>{text.retry}</Button>
        </p>
      ) : !data ? (
        <p role="status">{text.loading}</p>
      ) : (
        <>
          {data.access.length === 0 && <StudentEmpty text={parents.empty} />}
          <ul className="m-0 grid list-none gap-2 p-0">
            {data.access.map((access) => (
              <li
                key={access.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3.5 py-2.5"
              >
                <b>{access.parentName || parents.unnamed}</b>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => studentsApi.revokeParentAccess(card.id, access.id),
                      parents.revoked,
                    )
                  }
                >
                  {parents.revoke}
                </Button>
              </li>
            ))}
            {data.invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/60 px-3.5 py-2.5"
              >
                <span>
                  {parents.unnamedApplication} ·{" "}
                  {text.invite.expires(formatInstant(invitation.expiresAt, timezone))}
                </span>
                <Button
                  size="sm"
                  disabled={busy || card.status !== "active"}
                  onClick={() =>
                    void run(async () => {
                      const result = await studentsApi.reissueAdultInvitation(
                        card.id,
                        invitation.id,
                      );
                      setAdultLinks((links) => [
                        ...links.filter((link) => link.id !== invitation.id),
                        result,
                      ]);
                    }, "Новая ссылка создана. Прежняя ссылка недействительна.")
                  }
                >
                  Перевыпустить ссылку
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await studentsApi.revokeAdultInvitation(card.id, invitation.id);
                      setAdultLinks((links) => links.filter((link) => link.id !== invitation.id));
                    }, text.invitations.revoked)
                  }
                >
                  {parents.revokeLink}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {card.status === "active" && (
        <div className="grid gap-2">
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-bold">
              Приветствие для нового приглашения
            </summary>
            <label className="mt-3 grid gap-1 text-sm">
              Приветственное сообщение
              <textarea
                value={welcome}
                maxLength={2000}
                rows={3}
                disabled={busy}
                onChange={(event) => setWelcome(event.target.value)}
                className="w-full resize-y rounded-xl border border-input bg-card p-3 [font:inherit] focus-visible:outline-ring"
              />
              <span className="text-muted-foreground">
                Необязательно, до 2000 символов. Получатель увидит сообщение перед принятием
                приглашения.
              </span>
            </label>
          </details>
          {!card.hasStudentAccount && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => void invite("student")}>
                {studentLink ? "Перевыпустить ссылку ученика" : text.inviteStudent}
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await studentsApi.revokeStudentInvitation(card.id);
                    setStudentLink(null);
                  }, text.invitations.revoked)
                }
              >
                Отозвать ссылку ученика
              </Button>
            </div>
          )}
          <span>
            <Button
              disabled={busy || !data || data.access.length + data.invitations.length >= 2}
              onClick={() => void invite("parent")}
            >
              {text.inviteParent}
            </Button>
          </span>
          {!card.hasStudentAccount && (
            <p className="text-sm text-muted-foreground">
              Новая ссылка ученика заменяет предыдущую.
            </p>
          )}
          {!card.hasStudentAccount && studentLink && (
            <InvitationLink key={studentLink.id} link={studentLink} timezone={timezone} />
          )}
          {adultLinks.map((link) => (
            <InvitationLink
              key={link.id}
              link={link}
              label={parents.linkLabel}
              timezone={timezone}
            />
          ))}
        </div>
      )}
      {commandError && (
        <p role="alert" className="text-sm text-destructive">
          {commandError}
        </p>
      )}
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          Сохраняем изменения…
        </p>
      )}
    </StudentSection>
  );
}

function InvitationLink({
  link,
  label,
  timezone,
}: {
  link: IssuedInvitation;
  label?: string;
  timezone: string;
}) {
  return (
    <div className="grid gap-2">
      <LinkField url={link.url} label={label} />
      <p className="text-sm text-muted-foreground">
        {text.invite.expires(formatInstant(link.expiresAt, timezone))}. {text.invite.once}
      </p>
    </div>
  );
}
