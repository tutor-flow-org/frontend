import { useState } from "react";
import { CalendarClock, Send } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/shared/ui/kit/dialog";
import { Button } from "@/shared/cabinet/ui/button";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import { timezoneLabel } from "@/shared/dates/instant";
import { zonedParts } from "@/shared/dates/zoned";
import type { ChangeKind, OwnLesson } from "@/features/scheduling/api/participant-schedule";
import { ApiError, describeError } from "@/shared/api/client";
import { displayTime, localInstant } from "./model";
import styles from "./timetable.module.css";

export function ChangeDialog({
  lesson,
  zone,
  kind,
  disabled,
  submit,
}: {
  lesson: OwnLesson;
  zone: string;
  kind: ChangeKind;
  disabled: boolean;
  submit: (reason: string | null, proposed: string | null) => Promise<void>;
}) {
  const move = kind === "reschedule";
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const original = zonedParts(lesson.starts_at, zone);
  const send = async (form: FormData) => {
    if (sending || disabled) return;
    setError("");
    try {
      const proposed = move
        ? localInstant(String(form.get("day")) + "T" + String(form.get("time")), zone)
        : null;
      if (proposed && Date.parse(proposed) <= Date.now())
        throw new Error("Предложи время в будущем.");
      if (proposed && Date.parse(proposed) === Date.parse(lesson.starts_at))
        throw new Error("Выбери другую дату или время.");
      setSending(true);
      await submit(String(form.get("note") ?? "").trim() || null, proposed);
      setOpen(false);
    } catch (caught) {
      setError(
        caught instanceof Error && !(caught instanceof ApiError)
          ? caught.message
          : describeError(caught),
      );
    } finally {
      setSending(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!sending) {
          setOpen(value);
          setError("");
        }
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className={move ? styles.move : styles.cancel} disabled={disabled}>
          {move ? (
            <>
              <CalendarClock size={16} aria-hidden />
              Перенести
            </>
          ) : lesson.group ? (
            "Отменить участие"
          ) : (
            "Запросить отмену"
          )}
        </button>
      </DialogTrigger>
      <DialogContent className={styles.dialog}>
        <DialogTitle>
          {move ? "Перенос урока" : lesson.group ? "Отмена участия" : "Отмена урока"}
        </DialogTitle>
        <DialogDescription>
          {lesson.subject || lesson.title || "Занятие"}, {displayTime(lesson.starts_at, zone)} (
          {timezoneLabel(zone)})
        </DialogDescription>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(new FormData(event.currentTarget));
          }}
        >
          {move && (
            <div>
              <label className={labelClass}>
                Новая дата
                <input
                  name="day"
                  type="date"
                  defaultValue={original.date}
                  className={inputClass}
                  required
                />
              </label>
              <label className={labelClass}>
                Время ({timezoneLabel(zone)})
                <input
                  name="time"
                  type="time"
                  defaultValue={original.time}
                  className={inputClass}
                  required
                />
              </label>
            </div>
          )}
          <label className={labelClass}>
            Сообщение преподавателю
            <textarea
              name="note"
              maxLength={1000}
              rows={3}
              className={inputClass}
              placeholder="По желанию"
            />
          </label>
          <p>
            До решения преподавателя занятие останется в расписании на прежнее время.{" "}
            {move
              ? "Новое время не резервируется."
              : lesson.group
                ? "Запрос касается только твоего участия."
                : ""}
          </p>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" variant="primary" icon={Send} loading={sending} disabled={disabled}>
            Отправить запрос
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
