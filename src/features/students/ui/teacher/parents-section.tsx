import { useState } from "react";
import {
  studentsApi,
  studentsErrorCode,
  type TeacherCard,
  type CabinetRole,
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
  const [link, setLink] = useState<{ role: CabinetRole; url: string; expiresAt: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const load = () => cache.invalidate(keys.cardParents(card.id), keys.learner);
  const run = async (operation: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await operation();
      if (done) notify(done);
      await load();
    } catch (error) {
      notify(text.errors[studentsErrorCode(error)]);
    } finally {
      setBusy(false);
    }
  };

  const invite = (role: CabinetRole) =>
    run(async () => {
      const result = await studentsApi.invite(card.id, role);
      setLink({ role, url: result.url, expiresAt: result.expiresAt });
    });

  return (
    <StudentSection title={parents.connectionsTitle}>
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
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await studentsApi.revokeAdultInvitation(card.id, invitation.id);
                      setLink(null);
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
          {!card.hasStudentAccount && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => void invite("student")}>
                {text.inviteStudent}
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await studentsApi.revokeStudentInvitation(card.id);
                    setLink(null);
                  }, text.invitations.revoked)
                }
              >
                {text.invitations.revoke}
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
          {link && (
            <>
              <LinkField
                url={link.url}
                label={link.role === "parent" ? parents.linkLabel : text.invite.linkLabel}
              />
              <p className="text-sm text-muted-foreground">
                {text.invite.expires(formatInstant(link.expiresAt, timezone))}. {text.invite.once}
              </p>
            </>
          )}
        </div>
      )}
    </StudentSection>
  );
}
