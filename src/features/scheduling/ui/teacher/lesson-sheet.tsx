import {
  CompletionPaymentFields,
  completionAmount,
  type Draft,
} from "../../../finance/ui/completion-payments";
import type { Schema } from "@/shared/api/schema";
import { LessonMaterials } from "./lesson-materials";
import "@fontsource/nunito/900.css";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Check,
  Trash2,
  Users,
  Video,
  CircleX,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { formatLongDay } from "@/shared/dates/dates";
import { lessonColorStyle } from "../schedule-style";
import {
  lessonsApi,
  lessonsErrorCode,
  lessonWarning,
  toScheduleLesson,
  type Attendance,
  type LiveLesson,
} from "../../api/lessons";
import { describeError } from "../../../../shared/api/client";
import { CabinetLink } from "../../../../shared/cabinet/ui/cabinet-link";
import { workContextHref } from "../../../assignments/ui/works/work-context";
import { teacherRoutes } from "../../../../config/routes";
import type { TeacherCard } from "../../../students/api/students";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { lessonsText } from "../../content/lessons.ru";
import { cardColor } from "../../../../shared/cabinet/model/card-color";
import { formatCountdown } from "../../../../shared/cabinet/model/format";
import { lessonPhase } from "../../model/lessons";
import { initialsOf } from "../../../students/model/new-student";
import { toMinutes } from "../../../../shared/cabinet/model/time";
import { useZonedNow } from "../../../../shared/dates/use-zoned-now";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetDescription,
  SheetTitle,
} from "@/shared/ui/kit/sheet";
import { liveStudentsHref } from "../../../students/ui/teacher/use-live-students-url";
import { lessonTime } from "../lesson-meta";
import { useLessonFocus } from "../lesson-details";
import styles from "./lesson-sheet.module.css";
import { LessonPayments } from "../../../finance/ui/lesson-payments";
import { useSessionCache } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { LessonPanels, LessonHistory, LessonDialog, type Panel } from "./lesson-panels";
import { LessonJoinLink } from "../lesson-join-link";
import { LessonMeeting } from "./lesson-meeting";

const schedule = cabinet.teacher.schedule;
const text = schedule.live;

type Props = {
  lesson: LiveLesson | null;
  card: TeacherCard | null;
  timeZone: string;
  onClose: () => void;
  onChanged: (lesson: LiveLesson) => void;
  onConflict: () => void;
};

type Asking = "cancel" | null;

const replyLabels: Record<string, string> = {
  not_required: "Не требуется",
  pending: "Ожидается",
  accepted: "Подтверждено",
  declined: "Отказ",
  expired: "Срок истёк",
};

function CompletionForm({
  today,
  id,
  lesson,
  busy,
  onSave,
}: {
  lesson: LiveLesson;
  busy: boolean;
  id: string;
  today: string;
  onSave: (
    status: "completed" | "no_show",
    notes: string,
    marks: { card_id: string; attendance: Attendance }[],
    payments: Schema<"CompletionPayment">[],
  ) => void;
}) {
  const [status, setStatus] = useState<"completed" | "no_show">(
    lesson.status === "no_show" ? "no_show" : "completed",
  );
  const participants = lesson.participants ?? [];
  const [marks, setMarks] = useState<Record<string, Attendance>>(() =>
    Object.fromEntries(participants.map((part) => [part.card_id, part.attendance])),
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const billable =
    lesson.status === "scheduled" && status === "completed"
      ? participants.filter(
          (person) =>
            !person.cancelled &&
            marks[person.card_id] !== "absent" &&
            Number(person.price.amount) > 0,
        )
      : [];
  const [notes, setNotes] = useState(lesson.completionNotes ?? "");
  const field = "w-full rounded-md border border-input bg-card p-2 text-sm";
  return (
    <form
      id={id}
      className={styles.result}
      aria-label="Результат занятия"
      onSubmit={(event) => {
        event.preventDefault();
        const payments: Schema<"CompletionPayment">[] = [];
        for (const person of billable) {
          const draft = drafts[person.card_id];
          if (!draft || draft.mode === "later") continue;
          const amount = completionAmount(person, draft);
          if (!amount || !draft.date || draft.date > today) return;
          payments.push({ card_id: person.card_id, amount, received_on: draft.date });
        }
        onSave(
          status,
          notes,
          participants.map((part) => ({
            card_id: part.card_id,
            attendance:
              (status === "no_show" || part.cancelled) && marks[part.card_id] === "present"
                ? "unmarked"
                : (marks[part.card_id] ?? "unmarked"),
          })),
          payments,
        );
      }}
    >
      <fieldset className={styles.outcome} disabled={busy}>
        <legend>Итог</legend>
        <div>
          {(["completed", "no_show"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="outcome"
                value={value}
                checked={status === value}
                onChange={() => setStatus(value)}
              />
              <span>
                {status === value && <Check size={16} aria-hidden="true" />}
                {value === "completed" ? "Проведено" : "Не состоялось"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {participants.map((part) => (
        <label key={part.card_id} className="grid gap-1 text-sm font-bold">
          Посещаемость: {part.name}
          {part.cancelled ? " (отменено)" : ""}
          <select
            className={field}
            disabled={busy}
            value={
              (status === "no_show" || part.cancelled) && marks[part.card_id] === "present"
                ? "unmarked"
                : (marks[part.card_id] ?? "unmarked")
            }
            onChange={(event) =>
              setMarks((current) => ({
                ...current,
                [part.card_id]: event.target.value as Attendance,
              }))
            }
          >
            <option value="unmarked">Не отмечено</option>
            <option value="absent">Отсутствовал</option>
            {status === "completed" && !part.cancelled && (
              <option value="present">Присутствовал</option>
            )}
          </select>
        </label>
      ))}
      {billable.length > 0 && (
        <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
          {billable.map((person) => (
            <CompletionPaymentFields
              key={person.card_id}
              person={person}
              today={today}
              draft={drafts[person.card_id] ?? { mode: "later", amount: "", date: today }}
              onChange={(draft) =>
                setDrafts((current) => ({ ...current, [person.card_id]: draft }))
              }
            />
          ))}
        </fieldset>
      )}
      <label className="grid gap-1 text-sm font-bold">
        Комментарий к результату
        <textarea
          className={field}
          disabled={busy}
          maxLength={4000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
        />
      </label>
    </form>
  );
}

/** Действия зависят от состояния и времени урока: отмена — до начала, отметка — после начала (LES, SCHEDULE-5). */
export function LessonSheet({ lesson, card, timeZone, onClose, onChanged, onConflict }: Props) {
  const cache = useSessionCache();
  const { notify } = useNotifier();
  const focus = useLessonFocus();
  const resultId = useId();
  const editArea = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<Panel>(null);

  const [asking, setAsking] = useState<Asking>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => {
    setAsking(null);
    setPanel(null);
    setReason("");
    onClose();
  };

  const run = async (operation: () => Promise<LiveLesson>, success?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      const changed = await operation();
      onChanged(changed);
      notify(lessonWarning(changed) ?? success ?? text.sheet.done[changed.status]);
      void cache.invalidate(keys.lessonHistory(changed.id));
      setAsking(null);
      setReason("");
      return true;
    } catch (error) {
      const code = lessonsErrorCode(error);
      notify(describeError(error));
      if (code === "versionConflict" || code === "stateConflict") onConflict();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const view = lesson ? toScheduleLesson(lesson, timeZone) : null;
  const { today, now } = useZonedNow(timeZone, lesson !== null);
  const phase = view ? lessonPhase(view, today, now) : "upcoming";
  const canEditMeeting = lesson?.status === "scheduled" && phase !== "ended";
  const name =
    lesson?.group?.name ??
    (lesson && (lesson.participants?.length ?? 0) > 1
      ? lesson.participants?.map((part) => part.name).join(", ")
      : null) ??
    card?.name ??
    text.unknownStudent;

  const countdown =
    view && lesson?.status === "scheduled" && phase === "upcoming" && view.date === today
      ? formatCountdown(toMinutes(view.start) - toMinutes(now))
      : lesson?.status === "scheduled" && phase === "live"
        ? schedule.lesson.live
        : null;
  const showResult = phase !== "upcoming" && lesson?.status !== "cancelled";
  const canCancel = phase === "upcoming" && lesson?.status === "scheduled";
  const participantCount = lesson?.participants?.length ?? 0;
  const title = lesson?.title || schedule.lesson.noTopic;
  return (
    <Sheet
      open={lesson !== null}
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <SheetContent className={styles.panel} overlayClassName={styles.overlay} {...focus}>
        {lesson && view && (
          <>
            <header className={styles.heading}>
              <SheetTitle>{showResult ? "Результат занятия" : schedule.lesson.title}</SheetTitle>
              <SheetDescription>
                <CalendarDays size={16} aria-hidden="true" />
                {formatLongDay(view.date)}
              </SheetDescription>
            </header>
            <div className={styles.scroll}>
              <div
                className={styles.summary}
                style={lessonColorStyle({ color: cardColor(view.studentId) })}
              >
                <div className={styles.split}>
                  <b>{lessonTime(view)}</b>
                  <span className={styles.badge}>
                    {countdown || schedule.outcome[lesson.status]}
                  </span>
                </div>
                <CabinetLink
                  className={styles.student}
                  href={
                    lesson.group
                      ? teacherRoutes.groups
                      : liveStudentsHref(
                          card?.status === "archived" ? "archived" : "active",
                          lesson.cardId,
                        )
                  }
                >
                  <span aria-hidden="true">{initialsOf(name)}</span>
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {title} · {schedule.lesson.duration(lesson.durationMinutes)}
                    </small>
                  </div>
                  <ChevronRight size={17} aria-hidden="true" />
                </CabinetLink>
              </div>
              {lessonWarning(lesson) && <p role="status">{lessonWarning(lesson)}</p>}
              {canEditMeeting && showResult && (
                <LessonJoinLink url={lesson.meetingUrl} className={styles.primary} />
              )}
              {showResult && (
                <CompletionForm
                  today={today}
                  id={resultId}
                  key={`${lesson.id}-${lesson.version}`}
                  lesson={lesson}
                  busy={busy}
                  onSave={(status, notes, marks, payments) =>
                    void run(async () => {
                      const changed = await lessonsApi.attendance(
                        lesson,
                        status,
                        notes,
                        marks,
                        payments,
                      );
                      void cache.invalidate(keys.payments);
                      return changed;
                    })
                  }
                />
              )}
              <div ref={editArea}>
                <LessonPanels
                  lesson={lesson}
                  timeZone={timeZone}
                  upcoming={phase === "upcoming"}
                  onChanged={onChanged}
                  onReload={onConflict}
                  onClose={close}
                  panel={panel}
                  onPanelChange={setPanel}
                />
              </div>
              <div className={styles.rows}>
                {!!lesson.participants?.length && (
                  <details open={participantCount > 1 || undefined}>
                    <summary>
                      <Users aria-hidden="true" size={18} />
                      {participantCount > 1 ? "Участники" : schedule.types[view.type]}
                      <small>
                        {lesson.totalPrice
                          ? `${lesson.totalPrice.amount} ₽`
                          : participantCount > 1
                            ? participantCount
                            : lesson.participants[0]?.price
                              ? `${lesson.participants[0].price.amount} ₽`
                              : null}
                      </small>
                    </summary>
                    <div className={styles.people}>
                      {lesson.participants.map((part) => (
                        <div key={part.card_id} className="grid gap-1 text-sm">
                          <a
                            className="font-bold text-primary underline"
                            href={liveStudentsHref("active", part.card_id)}
                          >
                            {part.name}
                          </a>
                          <span>
                            {part.profile_subject ? `${part.profile_subject} · ` : ""}
                            {part.price && `${part.price.amount} ₽`}
                          </span>
                          <span>
                            {part.cancelled
                              ? "Участие отменено"
                              : `Подтверждение: ${replyLabels[part.confirmation?.state] ?? "Нет данных"}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                {canEditMeeting && (
                  <details>
                    <summary>
                      <Video aria-hidden="true" size={18} />
                      Онлайн-встреча{" "}
                      <small>{lesson.meetingUrl ? "Ссылка добавлена" : "Добавить ссылку"}</small>
                    </summary>{" "}
                    <LessonMeeting
                      key={lesson.id}
                      url={lesson.meetingUrl ?? null}
                      busy={busy}
                      onSave={(url) =>
                        run(
                          () => lessonsApi.setMeetingUrl(lesson, url),
                          url ? "Ссылка на встречу сохранена." : "Ссылка на встречу удалена.",
                        )
                      }
                    />
                  </details>
                )}
                {lesson.description && (
                  <p>
                    <b>{lessonsText.edit.description}</b> {lesson.description}
                  </p>
                )}
                {lesson.preparation && (
                  <p>
                    <b>{text.facts.preparation}</b> {lesson.preparation}
                  </p>
                )}
                <LessonMaterials lesson={lesson} />
                <CabinetLink className={styles.row} href={workContextHref({ lessonId: lesson.id })}>
                  <BookOpen size={18} aria-hidden="true" />
                  Назначить работу участникам
                  <ChevronRight size={16} aria-hidden="true" />
                </CabinetLink>
                <LessonPayments key={lesson.id} lesson={lesson} timezone={timeZone} />
                <LessonHistory lesson={lesson} timeZone={timeZone} onReload={onConflict} />
              </div>
              <div className={styles.note}>
                <div className={styles.split}>
                  <b>Личная заметка</b>
                  <button
                    type="button"
                    aria-label="Изменить заметку"
                    onClick={() => {
                      setPanel("edit");
                      requestAnimationFrame(() =>
                        editArea.current?.querySelector("textarea")?.focus(),
                      );
                    }}
                  >
                    {lessonsText.edit.open}
                  </button>
                </div>
                <p>{lesson.privateNote || schedule.lesson.noLessonNote}</p>
              </div>
              {lesson.outcomeReason && (
                <p>
                  <b>{text.facts.reason}</b> {lesson.outcomeReason}
                </p>
              )}
              <div className={styles.split}>
                {canCancel && (
                  <button
                    type="button"
                    className={styles.cancel}
                    onClick={() => setAsking("cancel")}
                  >
                    <CircleX size={16} aria-hidden="true" />
                    {text.sheet.cancel}
                  </button>
                )}
                <button type="button" className={styles.remove} onClick={() => setPanel("delete")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {lessonsText.remove.open}
                </button>
              </div>
            </div>
            <SheetFooter className={styles.footer}>
              <Button onClick={close} disabled={busy}>
                Закрыть
              </Button>
              {showResult && (
                <Button
                  form={resultId}
                  type="submit"
                  className={styles.primary}
                  variant="primary"
                  loading={busy}
                >
                  Сохранить результат
                </Button>
              )}
              {canEditMeeting && !showResult && (
                <LessonJoinLink url={lesson.meetingUrl} className={styles.primary} />
              )}
              {lesson.status === "cancelled" && phase === "upcoming" && (
                <Button
                  variant="primary"
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => void run(() => lessonsApi.restore(lesson))}
                >
                  {text.sheet.restore}
                </Button>
              )}
            </SheetFooter>
            {asking && canCancel && (
              <LessonDialog
                title="Отменить урок?"
                description={`${name} · ${formatLongDay(view.date)} · ${view.start}`}
                busy={busy}
                back={() => setAsking(null)}
                action={
                  <Button
                    loading={busy}
                    className={styles.destructive}
                    onClick={() => void run(() => lessonsApi.cancel(lesson, reason))}
                  >
                    {text.sheet.confirmCancel}
                  </Button>
                }
              >
                <label>
                  {text.sheet.cancelReason} · {text.sheet.cancelReasonHint}
                  <textarea
                    value={reason}
                    rows={3}
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                {lesson.seriesId && (
                  <p className={styles.hint}>Другие уроки серии останутся в расписании.</p>
                )}
              </LessonDialog>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
