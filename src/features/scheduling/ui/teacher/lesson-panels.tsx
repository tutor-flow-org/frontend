import { CalendarClock, CalendarDays, Pencil, Repeat2, History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
} from "@/shared/ui/kit/dialog";
import { timezoneLabel } from "@/shared/dates/instant";
import styles from "./lesson-sheet.module.css";
import { selfBookingEnabled } from "@/config/env";
import { LessonTimeOptions } from "./lesson-time-options";
import { CabinetDetails } from "../../../../shared/cabinet/cabinet-details";
import { useState, type ReactNode } from "react";
import {
  lessonRequestsApi,
  type AbsenceNotice,
  type CabinetRole,
  type RescheduleRequest,
} from "../../api/lesson-requests";
import {
  lessonsApi,
  lessonsErrorCode,
  lessonWarning,
  type LessonChange,
  type LessonContent,
  type LiveLesson,
} from "../../api/lessons";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { lessonsText } from "../../content/lessons.ru";
import { formatLongDay } from "../../../../shared/dates/dates";
import { MIN_LIVE_DURATION, MAX_LIVE_DURATION } from "../../model/live-lesson";
import { LocalTimeError, zonedParts, zonedToUtc } from "../../../../shared/dates/zoned";
import { Button } from "../../../../shared/cabinet/ui/button";
import { cx } from "../../../../shared/cabinet/ui/cx";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import { useSessionCache, useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { SeriesOperations } from "./series-operations";

const text = lessonsText;
const errors = cabinet.teacher.schedule.live.errors;

export const fieldClass =
  "w-full rounded-md border border-input bg-card px-3 py-2 text-base [font-family:inherit] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-bold text-muted-foreground">
        {label}
        {hint && <span className="font-semibold"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}

/** Момент API на часах зоны: «Понедельник, 23 ноября · 17:00». */
export function whenLabel(iso: string, timeZone: string): string {
  const { date, time } = zonedParts(iso, timeZone);
  return `${formatLongDay(date)} · ${time}`;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 px-4 pt-5">
      <h3 className="m-0 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Предложения переноса: кто предложил, даты «было → станет», причина; решить или отозвать — по флагам сервера. */
export function RequestsList({
  cabinet: role,
  items,
  timeZone,
  onDone,
  lesson,
}: {
  cabinet: CabinetRole;
  items: RescheduleRequest[];
  timeZone: string;
  onDone: () => void;
  lesson: LiveLesson;
}) {
  const { notify } = useNotifier();
  const [busy, setBusy] = useState(false);
  if (items.length === 0) return null;
  const run = async (operation: () => Promise<RescheduleRequest>) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await operation();
      notify(text.requestStatus[result.status]);
      onDone();
    } catch (error) {
      notify(describeError(error));
      onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title="Запросы участников">
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((item) => (
          <li key={item.id} className="grid gap-1.5 rounded-xl border bg-card p-3">
            <b className="text-sm font-extrabold">
              {lesson.participants?.find((part) => part.card_id === item.cardId)?.name ??
                "Участник"}{" "}
              · {item.kind === "cancel" ? "Отмена" : "Перенос"} · {text.requestStatus[item.status]}
            </b>
            {item.occurrences.map((occurrence) => (
              <span key={occurrence.lessonId} className="text-sm font-semibold tabular-nums">
                {whenLabel(lesson.startsAt, timeZone)} →{" "}
                {whenLabel(occurrence.proposedStartsAt, timeZone)}
              </span>
            ))}
            {item.reason && <span className="text-sm text-muted-foreground">{item.reason}</span>}
            {(item.canResolve || item.canWithdraw) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {item.canResolve && (
                  <>
                    <Button
                      variant="lime"
                      disabled={busy}
                      onClick={() =>
                        void run(() => lessonRequestsApi.resolve(role, item, "accept"))
                      }
                    >
                      {item.kind === "cancel" ? "Принять отмену" : text.requests.accept}
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(() => lessonRequestsApi.resolve(role, item, "decline"))
                      }
                    >
                      {text.requests.decline}
                    </Button>
                  </>
                )}
                {item.canWithdraw && (
                  <Button
                    disabled={busy}
                    onClick={() => void run(() => lessonRequestsApi.withdraw(role, item))}
                  >
                    {text.requests.withdraw}
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function NoticesList({
  cabinet: role,
  items,
  onDone,
}: {
  cabinet: CabinetRole;
  items: AbsenceNotice[];
  onDone: () => void;
}) {
  const { notify } = useNotifier();
  if (items.length === 0) return null;
  const withdraw = async (notice: AbsenceNotice) => {
    try {
      await lessonRequestsApi.withdrawNotice(role, notice);
      notify(text.notices.withdrawn);
    } catch (error) {
      notify(errors[lessonsErrorCode(error)]);
    }
    onDone();
  };
  return (
    <Section title={text.notices.title}>
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((notice) => (
          <li
            key={notice.id}
            className="grid gap-1 rounded-xl border bg-[var(--cab-warn-soft)] p-3"
          >
            <b className="text-sm font-extrabold">
              {text.roles[notice.requesterRole]} · {text.noticeStatus[notice.status]}
            </b>
            {notice.reason && <span className="text-sm">{notice.reason}</span>}
            {notice.canWithdraw && (
              <div className="pt-1">
                <Button onClick={() => void withdraw(notice)}>{text.notices.withdraw}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function HistoryList({
  items,
  timeZone,
}: {
  items: { event: string; occurredAt: string; detail?: string | null; who?: string | null }[];
  timeZone: string;
}) {
  return (
    <Section title={text.history.title}>
      {items.length === 0 ? (
        <p className="m-0 text-sm font-semibold text-muted-foreground">{text.history.empty}</p>
      ) : (
        <ol className="m-0 grid list-none gap-0 border-l-2 border-border py-0 pr-0 pl-4">
          {items.map((item, index) => (
            <li
              key={`${item.event}-${item.occurredAt}-${index}`}
              className="relative grid gap-0.5 pb-3 before:absolute before:top-1.5 before:-left-[21px] before:size-2 before:rounded-full before:bg-primary"
            >
              <b className="text-sm font-extrabold">{text.events[item.event] ?? item.event}</b>
              {item.detail && <span className="text-sm">{item.detail}</span>}
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {whenLabel(item.occurredAt, timeZone)}
                {item.who ? ` · ${item.who}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function changeDetail(change: LessonChange, timeZone: string): string | null {
  if (change.event === "lesson_rescheduled" && change.before?.starts_at && change.after?.starts_at)
    return `${whenLabel(change.before.starts_at, timeZone)} → ${whenLabel(change.after.starts_at, timeZone)}`;
  if (change.changedFields.length > 0)
    return change.changedFields.map((field) => text.fields[field] ?? field).join(", ");
  return change.reason;
}

export type Panel = "move" | "edit" | "series" | "delete" | null;

type Props = {
  lesson: LiveLesson;
  timeZone: string;
  onChanged: (lesson: LiveLesson) => void;
  onReload: () => void;
  onClose: () => void;
  upcoming: boolean;
  panel: Panel;
  onPanelChange: (panel: Panel) => void;
};

export function LessonDialog({
  title,
  description,
  busy,
  back,
  children,
  action,
}: {
  title: string;
  description: string;
  busy: boolean;
  back: () => void;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) back();
      }}
    >
      <DialogContent
        overlayClassName={styles.overlay}
        className={styles.dialog}
        showCloseButton={!busy}
      >
        <DialogHeader className={styles.dialogHeading}>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className={styles.dialogBody}>{children}</div>
        <DialogFooter className={styles.footer}>
          <Button disabled={busy} onClick={back}>
            Назад
          </Button>
          {action}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LessonHistory({
  lesson,
  timeZone,
  onReload,
}: Pick<Props, "lesson" | "timeZone" | "onReload">) {
  const cache = useSessionCache();
  const requestKey = keys.teacherRequests(lesson.id);
  const historyKey = keys.lessonHistory(lesson.id);
  const requestsQuery = useSessionQuery(requestKey, (signal) =>
    lessonRequestsApi.requests("teacher", lesson.id, signal),
  );
  const historyQuery = useSessionQuery(historyKey, (signal) =>
    lessonsApi.history(lesson.id, signal),
  );
  const requests = requestsQuery.data ?? [];
  const history = historyQuery.data ?? [];
  const failure = requestsQuery.error ?? historyQuery.error;
  const loadError = failure ? describeError(failure) : "";
  const load = () => {
    void cache.invalidate(requestKey, historyKey);
  };

  return (
    <details className={styles.history}>
      <summary>
        <History aria-hidden="true" size={18} />
        История и запросы{" "}
        {requests.some((item) => item.status === "pending") && (
          <span className={styles.badge}>Ожидают решения</span>
        )}
      </summary>
      {loadError ? (
        <Section title="История и запросы">
          <p role="alert">{loadError}</p>
          <Button onClick={load}>Повторить загрузку</Button>
        </Section>
      ) : requestsQuery.isPending || historyQuery.isPending ? (
        <p role="status">Загружаем историю и запросы…</p>
      ) : (
        <>
          <RequestsList
            cabinet="teacher"
            items={requests}
            lesson={lesson}
            timeZone={timeZone}
            onDone={() => {
              void load();
              onReload();
            }}
          />
          <HistoryList
            items={history.map((item) => ({
              event: item.event,
              occurredAt: item.occurredAt,
              detail: changeDetail(item, timeZone),
            }))}
            timeZone={timeZone}
          />
        </>
      )}
      {!loadError &&
        !requestsQuery.isPending &&
        !historyQuery.isPending &&
        requests.length === 0 &&
        history.length === 0 && <p>История пока пуста.</p>}
    </details>
  );
}

export function LessonPanels({
  lesson,
  timeZone,
  onChanged,
  onReload,
  onClose,
  upcoming,
  panel,
  onPanelChange: setPanel,
}: Props) {
  const { notify } = useNotifier();
  const cache = useSessionCache();
  const [deleting, setDeleting] = useState(false);
  const back = () => setPanel(null);
  const fail = (error: unknown) => {
    const code = lessonsErrorCode(error);
    notify(error instanceof LocalTimeError ? error.message : describeError(error));
    if (code === "versionConflict" || code === "stateConflict" || code === "precondition")
      onReload();
  };

  return (
    <>
      <div
        className={styles.actions}
        role="group"
        aria-label={cabinet.teacher.schedule.live.sheet.status}
      >
        {upcoming && lesson.status === "scheduled" && (
          <Button icon={CalendarClock} onClick={() => setPanel("move")}>
            {text.move.open}
          </Button>
        )}
        <Button
          icon={Pencil}
          aria-expanded={panel === "edit"}
          onClick={() => setPanel(panel === "edit" ? null : "edit")}
        >
          {text.edit.open}
        </Button>
        {lesson.seriesId && (
          <Button
            icon={Repeat2}
            aria-label="Управление серией"
            aria-expanded={panel === "series"}
            onClick={() => setPanel(panel === "series" ? null : "series")}
          >
            Серия
          </Button>
        )}
      </div>
      {panel === "move" && upcoming && lesson.status === "scheduled" && (
        <MovePanel
          key={lesson.id}
          back={back}
          onConflict={onReload}
          lesson={lesson}
          timeZone={timeZone}
          onSent={(changed) => {
            notify(lessonWarning(changed) ?? "Новое время сохранено.");
            onChanged(changed);
            onReload();
            setPanel(null);
            void cache.invalidate(keys.teacherRequests(lesson.id), keys.lessonHistory(lesson.id));
          }}
          onError={fail}
        />
      )}
      {panel === "edit" && (
        <EditPanel
          key={lesson.version}
          lesson={lesson}
          onSaved={(changed, many) => {
            notify(text.edit.saved);
            setPanel(null);
            onChanged(changed);
            if (many) onReload();
          }}
          onError={fail}
        />
      )}
      {panel === "series" && lesson.seriesId && (
        <div className="px-4 pt-4">
          <SeriesOperations
            seriesId={lesson.seriesId}
            timeZone={timeZone}
            onDone={() => {
              onReload();
            }}
          />
        </div>
      )}
      {panel === "delete" && (
        <LessonDialog
          title="Удалить урок?"
          description={whenLabel(lesson.startsAt, timeZone)}
          busy={deleting}
          back={back}
          action={
            <Button
              className={styles.destructive}
              loading={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await lessonsApi.remove(lesson);
                  notify(text.remove.done);
                  onReload();
                  onClose();
                } catch (error) {
                  fail(error);
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {text.remove.confirm}
            </Button>
          }
        >
          <p>{text.remove.warn}</p>
        </LessonDialog>
      )}
    </>
  );
}

function MovePanel({
  back,
  onConflict,
  lesson,
  timeZone,
  onSent,
  onError,
}: {
  lesson: LiveLesson;
  timeZone: string;
  back: () => void;
  onConflict: () => void;
  onSent: (changed: LiveLesson) => void;
  onError: (error: unknown) => void;
}) {
  const start = zonedParts(lesson.startsAt, timeZone);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [duration, setDuration] = useState(lesson.durationMinutes);
  const [busy, setBusy] = useState(false);
  const validDuration =
    Number.isInteger(duration) && duration >= MIN_LIVE_DURATION && duration <= MAX_LIVE_DURATION;

  const send = async () => {
    if (busy || !date || !time || !validDuration) return;
    setBusy(true);
    try {
      const start = zonedToUtc(date, time, timeZone);
      const local = zonedParts(start, timeZone);
      if (local.date !== date || local.time !== time)
        throw new Error("Такого местного времени нет.");
      onSent(await lessonsApi.reschedule(lesson, start, duration));
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <LessonDialog
      title="Перенести урок"
      description={
        [
          lesson.group?.name ?? lesson.participants?.map((person) => person.name).join(", "),
          lesson.title,
        ]
          .filter(Boolean)
          .join(" · ") || "Занятие"
      }
      busy={busy}
      back={back}
      action={
        <Button
          variant="primary"
          disabled={busy || !date || !time || !validDuration}
          onClick={() => void send()}
        >
          Сохранить новое время
        </Button>
      }
    >
      <div className={styles.note}>
        <small>Сейчас</small>
        <b>
          {whenLabel(lesson.startsAt, timeZone)} · {lesson.durationMinutes} мин
        </b>
      </div>
      <h3>
        <CalendarDays size={18} aria-hidden="true" /> Новое время
      </h3>
      <div className={styles.moveFields}>
        <Field label={text.move.date}>
          <input
            type="date"
            className={fieldClass}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label={text.move.time}>
          <input
            type="time"
            className={fieldClass}
            value={time}
            onChange={(event) => setTime(event.target.value)}
          />
        </Field>
        <Field label={text.move.duration}>
          <input
            type="number"
            min={MIN_LIVE_DURATION}
            max={MAX_LIVE_DURATION}
            step={1}
            className={cx(fieldClass, "w-24")}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          />
        </Field>
      </div>
      <p className={styles.hint}>
        {timezoneLabel(timeZone)}
        {lesson.seriesId && " · Изменится только этот урок серии."}
      </p>{" "}
      {selfBookingEnabled && !lesson.group && (lesson.participants?.length ?? 0) === 1 && (
        <div className="px-4">
          <CabinetDetails title="Подробнее: предложить время на выбор">
            <LessonTimeOptions lesson={lesson} timezone={timeZone} onConflict={onConflict} />
          </CabinetDetails>
        </div>
      )}
    </LessonDialog>
  );
}

function EditPanel({
  lesson,
  onSaved,
  onError,
}: {
  lesson: LiveLesson;
  onSaved: (lesson: LiveLesson, many: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const [draft, setDraft] = useState<LessonContent>({
    title: lesson.title,
    description: lesson.description,
    preparation: lesson.preparation,
    privateNote: lesson.privateNote,
  });
  const [busy, setBusy] = useState(false);

  const changes = (): Partial<LessonContent> => {
    const result: Partial<LessonContent> = {};
    const norm = (value: string | null) => (value?.trim() ? value.trim() : null);
    if (draft.title.trim() !== lesson.title) result.title = draft.title.trim();
    if (norm(draft.privateNote) !== lesson.privateNote)
      result.privateNote = norm(draft.privateNote);
    return result;
  };

  const save = async () => {
    const diff = changes();
    if (busy || !draft.title.trim() || Object.keys(diff).length === 0) return;
    setBusy(true);
    try {
      onSaved(await lessonsApi.update(lesson, diff), false);
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof LessonContent) => (event: { target: { value: string } }) =>
    setDraft({ ...draft, [key]: event.target.value });

  return (
    <div className="grid gap-3 px-4 pt-4">
      <Field label={text.edit.title}>
        <input
          className={fieldClass}
          value={draft.title}
          maxLength={200}
          onChange={set("title")}
          aria-invalid={!draft.title.trim()}
        />
      </Field>
      {!draft.title.trim() && (
        <span className="text-sm font-semibold text-destructive">{text.edit.empty}</span>
      )}
      <Field label={text.edit.note} hint={text.edit.noteHint}>
        <textarea
          rows={2}
          className={cx(fieldClass, "resize-y")}
          value={draft.privateNote ?? ""}
          onChange={set("privateNote")}
        />
      </Field>

      <Button
        variant="primary"
        disabled={busy || !draft.title.trim() || Object.keys(changes()).length === 0}
        onClick={() => void save()}
      >
        {text.edit.save}
      </Button>
    </div>
  );
}
