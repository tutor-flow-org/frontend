import { ChangeDialog } from "./change-dialog";
import styles from "./timetable.module.css";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import { timezoneLabel } from "../../../shared/dates/instant";
import { useState } from "react";
import {
  participantSchedule as api,
  type OwnLesson,
  type ChangeKind,
} from "../../scheduling/api/participant-schedule";
import type { CabinetRole } from "../../students/api/students";
import { useSessionQuery } from "../../../shared/api/query";
import { keys } from "../../../shared/api/query-keys";
import { describeError } from "../../../shared/api/client";
import { Button } from "../../../shared/cabinet/ui/button";
import { LessonJoinLink } from "../../scheduling/ui/lesson-join-link";
import { lessonJoinUrl } from "../../scheduling/model/meeting-url";
import {
  canWithdraw,
  confirmationLabels,
  displayTime,
  editableLesson,
  localInstant,
  requestLabels,
} from "./model";

export function LessonActions({
  cabinetRole: role,
  lesson,
  zone,
  accountId,
  now,
  canManageSchedule,
  onChanged,
  studentPlan = false,
}: {
  cabinetRole: CabinetRole;
  lesson: OwnLesson;
  zone: string;
  accountId: string | null;
  now: number;
  canManageSchedule: boolean;
  studentPlan?: boolean;
  onChanged: () => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState("");
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState<ChangeKind>("cancel");
  const [reason, setReason] = useState("");
  const [start, setStart] = useState("");
  const { card_id, id, series_id } = lesson;
  const changesQuery = useSessionQuery(
    keys.learnerChanges(role, card_id, id),
    (signal) => api.changes(role, lesson, signal),
    expanded || studentPlan,
  );
  const seriesQuery = useSessionQuery(
    keys.learnerSeries(role, card_id, series_id ?? ""),
    (signal) => api.series(role, card_id, series_id ?? "", signal),
    (expanded || studentPlan) && !!series_id,
  );
  const changes = changesQuery.data;
  const series = series_id ? seriesQuery.data : undefined;
  const queryError = changesQuery.error ?? (series_id ? seriesQuery.error : null);
  const error = commandError || (queryError ? describeError(queryError) : "");
  const run = async (action: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      await onChanged();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    try {
      const proposed = kind === "reschedule" && start ? localInstant(start, zone) : null;
      if (proposed && Date.parse(proposed) <= Date.now())
        throw new Error("Предложите будущее время.");
      void run(
        () => api.change(role, lesson, kind, reason.trim() || null, proposed),
        "Запрос отправлен преподавателю.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Проверьте время.");
    }
  };
  const editable = editableLesson(lesson, now);
  const joinUrl = !studentPlan && lessonJoinUrl(lesson, now);
  const canRequest =
    canManageSchedule &&
    editable &&
    changes &&
    !changesQuery.error &&
    !changes.some((change) => change.state === "pending");
  const submit = (action: ChangeKind) => async (reason: string | null, proposed: string | null) => {
    await api.change(role, lesson, action, reason, proposed);
    setError("");
    setMessage("Запрос отправлен преподавателю.");
    await onChanged();
  };
  return (
    <div className="grid gap-2">
      {(!studentPlan || lesson.can_reply || lesson.confirmation.state === "expired") && (
        <p className="text-sm">
          {confirmationLabels[lesson.confirmation.state]}
          {lesson.confirmation.deadline && " до " + displayTime(lesson.confirmation.deadline, zone)}
        </p>
      )}
      {canManageSchedule && lesson.can_reply && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={busy}
            onClick={() =>
              void run(() => api.reply(role, lesson, "accepted"), "Участие подтверждено.")
            }
          >
            Подтвердить
          </Button>
          <Button
            disabled={busy}
            onClick={() => void run(() => api.reply(role, lesson, "declined"), "Отказ отправлен.")}
          >
            Отказаться
          </Button>
        </div>
      )}
      {joinUrl && (
        <div>
          <LessonJoinLink url={joinUrl} />
        </div>
      )}
      {studentPlan && canRequest && (
        <div className={styles.actions}>
          {!lesson.group && (
            <ChangeDialog
              lesson={lesson}
              zone={zone}
              kind="reschedule"
              disabled={busy}
              submit={submit("reschedule")}
            />
          )}
          <ChangeDialog
            lesson={lesson}
            zone={zone}
            kind="cancel"
            disabled={busy}
            submit={submit("cancel")}
          />
        </div>
      )}
      {!studentPlan && (
        <div>
          <Button
            disabled={busy}
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? "Скрыть запросы и серию" : "Запросы и серия"}
          </Button>
        </div>
      )}
      {(expanded || (studentPlan && (series || !!changes?.length))) && (
        <div className="grid gap-3 rounded-xl border p-3">
          {series && (
            <div className="grid gap-2">
              <b>Повторяющиеся занятия</b>
              {series.segments.map((segment) => (
                <p key={segment.id}>
                  {segment.title || "Серия"}, {confirmationLabels[segment.confirmation.state]}
                </p>
              ))}
              {canManageSchedule && series.can_reply && !series.deleted && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => api.replySeries(role, card_id, series, "accepted"),
                        "Серия подтверждена.",
                      )
                    }
                  >
                    Подтвердить серию
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => api.replySeries(role, card_id, series, "declined"),
                        "Отказ от серии отправлен.",
                      )
                    }
                  >
                    Отказаться от серии
                  </Button>
                </div>
              )}
            </div>
          )}
          {(!studentPlan || !!changes?.length) && <b>Запросы изменения</b>}
          {!changes && !error && <p role="status">Загружаем запросы…</p>}
          {!studentPlan && changes?.length === 0 && <p>Запросов нет.</p>}
          {changes?.map((change) => (
            <div key={change.id} className="grid gap-1 border-b pb-2">
              <span>
                {change.kind === "cancel" ? "Отмена" : "Перенос"}, {requestLabels[change.state]}
              </span>
              {studentPlan && change.state === "pending" && (
                <p>Пока преподаватель не ответил, время урока остаётся прежним.</p>
              )}
              {change.reason && <p className="whitespace-pre-wrap">{change.reason}</p>}
              {change.proposed_start && <p>{displayTime(change.proposed_start, zone)}</p>}
              {canManageSchedule && canWithdraw(lesson, change, accountId, now) && (
                <div>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(() => api.withdrawChange(role, lesson, change.id), "Запрос отозван.")
                    }
                  >
                    Отозвать запрос
                  </Button>
                </div>
              )}
            </div>
          ))}
          {!studentPlan && canRequest && (
            <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
              <legend className="font-bold">Новый запрос</legend>
              <p className="text-sm text-muted-foreground">
                Запрос может отправить только ответственный за расписание. Решение принимает
                преподаватель.
              </p>
              <label className={labelClass}>
                Действие
                <select
                  aria-label="Действие"
                  className={inputClass}
                  value={kind}
                  onChange={(event) => setKind(event.target.value as ChangeKind)}
                >
                  <option value="cancel">Попросить отменить</option>
                  {!lesson.group && <option value="reschedule">Попросить перенести</option>}
                </select>
              </label>
              {kind === "reschedule" && (
                <label className={labelClass}>
                  Предлагаемое время (необязательно), {timezoneLabel(zone)}
                  <input
                    className={inputClass}
                    type="datetime-local"
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                  />
                </label>
              )}
              <label className={labelClass}>
                Причина (необязательно)
                <textarea
                  className={inputClass}
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <div>
                <Button disabled={busy} onClick={send}>
                  Отправить запрос
                </Button>
              </div>
            </fieldset>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            disabled={busy}
            onClick={() => {
              setError("");
              void onChanged();
            }}
          >
            Обновить данные
          </Button>
        </div>
      )}
    </div>
  );
}
