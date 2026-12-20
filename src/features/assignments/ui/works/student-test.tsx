import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { StudentFennec } from "@/shared/cabinet/ui/student-fennec";
import { PaperSubmission } from "./paper";
import { ApiError } from "../../../../shared/api/client";
import { useSessionCache } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { Button } from "../../../../shared/cabinet/ui/button";
import type { MaterialFile } from "../../api/assignments";
import {
  describeWorkError,
  worksApi,
  type QuestionPreview,
  type StudentItem,
  type StudentWorkDetail,
  type TestAnswer,
  type TestAttempt,
} from "../../api/works";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
import { WorkContent } from "./work-content";
import { RichText } from "../rich-text";

type Draft = Record<string, TestAnswer | null>;

const MAX_ANSWER_LENGTH = 4000;

function AnswerField({
  question,
  index,
  value,
  onChange,
}: {
  question: QuestionPreview;
  index: number;
  value: TestAnswer | null;
  onChange: (value: TestAnswer | null) => void;
}) {
  const name = `Ответ на вопрос ${index + 1}`;
  const fieldId = useId();
  if (question.answer_type === "multiple" || question.answer_type === "single") {
    const checked = Array.isArray(value) ? value : [];
    const multiple = question.answer_type === "multiple";
    return (
      <div role="group" aria-label={name} className="grid gap-2">
        {question.options.map((option, optionIndex) => (
          <label key={optionIndex} className="flex items-start gap-2 break-words">
            <input
              className="mt-1"
              type={multiple ? "checkbox" : "radio"}
              name={fieldId}
              checked={checked.includes(optionIndex)}
              onChange={(event) =>
                onChange(
                  multiple
                    ? event.target.checked
                      ? [...checked, optionIndex]
                      : checked.filter((entry) => entry !== optionIndex)
                    : [optionIndex],
                )
              }
            />
            {option}
          </label>
        ))}
        {!multiple && checked.length > 0 && (
          <Button size="sm" onClick={() => onChange(null)}>
            Очистить ответ
          </Button>
        )}
      </div>
    );
  }
  const text = typeof value === "string" ? value : "";
  return (
    <textarea
      className={inputClass}
      rows={question.answer_type === "short" ? 1 : 4}
      aria-label={name}
      value={text}
      maxLength={MAX_ANSWER_LENGTH}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function StudentTest({
  item,
  work,
  files,
  reload,
}: {
  item: StudentItem;
  work: StudentWorkDetail;
  files: MaterialFile[];
  reload: () => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<Draft>({});
  const [error, setError] = useState("");
  const [versionConflict, setVersionConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [now, setNow] = useState(Date.now);
  const lock = useRef(false);
  const cache = useSessionCache();
  const { card_id, id: workId } = work;
  const { id: itemId, attempt } = item;
  const result = item.result;
  const timeLimit = item.test?.time_limit_seconds ?? null;
  const target = { card_id, work_id: workId, item_id: itemId };
  const timeLeft =
    attempt?.expires_at && !attempt.submitted_at
      ? Math.max(0, Math.ceil((Date.parse(attempt.expires_at) - now) / 1000))
      : null;
  const expired = timeLeft === 0;
  const submitted = Boolean(attempt?.submitted_at);
  // Не поздравляем при повторном открытии уже сданной работы.
  const wasSubmitted = useRef(submitted);
  useEffect(() => {
    if (submitted && !wasSubmitted.current) {
      toast(
        <span className="flex items-center gap-3">
          <StudentFennec celebration />
          Тест сдан!
        </span>,
        { duration: 3200 },
      );
    }
    wasSubmitted.current = submitted;
  }, [submitted]);
  const deadlinePassed = !work.allow_late && Boolean(work.due_at && Date.parse(work.due_at) <= now);
  const trackingTime = !expired && !submitted && Boolean(attempt?.expires_at || work.due_at);
  const canEdit = !work.archived && !work.cancelled_at && !deadlinePassed && !expired && !submitted;
  const pending = Object.keys(draft).length;
  const apply = useCallback(
    async (next: TestAttempt) => {
      await cache.set<StudentWorkDetail>(
        keys.studentWork(card_id, workId),
        (current) =>
          current && {
            ...current,
            items:
              current.items?.map((row) => (row.id === itemId ? { ...row, attempt: next } : row)) ??
              null,
          },
      );
      if (next.submitted_at)
        await cache.invalidate(keys.studentWorkLists, keys.studentWorks(card_id), keys.works);
    },
    [cache, card_id, itemId, workId],
  );

  const recordError = (reason: unknown) => {
    setVersionConflict(reason instanceof ApiError && reason.code === "work_conflict");
    setError(describeWorkError(reason));
  };

  const save = useCallback(
    async (submit = false) => {
      if (!attempt || lock.current || !canEdit) return;
      lock.current = true;
      setBusy(true);
      setError("");
      setVersionConflict(false);
      let next = attempt;
      try {
        const path = { card_id, work_id: workId, item_id: itemId };
        for (const [questionId, answer] of Object.entries(draft)) {
          next = await worksApi.saveTestAnswer(path, questionId, answer, next.revision);
          if (next.submitted_at) break;
          setDraft((current) => {
            const remaining = { ...current };
            delete remaining[questionId];
            return remaining;
          });
        }
        if (submit && !next.submitted_at) next = await worksApi.submitTest(path, next.revision);
        if (next.submitted_at) setConfirm(false);
      } catch (reason) {
        recordError(reason);
      } finally {
        try {
          await apply(next);
        } finally {
          lock.current = false;
          setBusy(false);
        }
      }
    },
    [apply, attempt, canEdit, card_id, draft, itemId, workId],
  );

  useEffect(() => {
    if (!trackingTime) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [trackingTime]);
  useEffect(() => {
    if (expired) void reload();
  }, [expired, reload]);
  useEffect(() => {
    if (!submitted) return;
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [submitted, reload]);
  useEffect(() => {
    if (!canEdit || !attempt || !pending || busy || error || confirm) return;
    const timer = window.setTimeout(() => void save(), 900);
    return () => window.clearTimeout(timer);
  }, [attempt, busy, canEdit, confirm, error, pending, save]);

  const start = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await apply(await worksApi.startTest(target));
      setNow(Date.now());
    } catch (reason) {
      recordError(reason);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <section className="grid gap-3 rounded-xl border p-3" aria-label="Выполнение теста">
      {!attempt && (
        <div className="grid gap-2">
          {item.attempt_available === false ? (
            <p>Для нового прохождения попросите преподавателя выдать тест ещё раз.</p>
          ) : canEdit && item.paper && item.test && item.paper_version ? (
            <PaperSubmission
              test={item.test}
              target={{ ...target, paper_version: item.paper_version }}
              apply={apply}
            />
          ) : canEdit ? (
            <>
              {timeLimit !== null && (
                <p>
                  После начала пойдёт отсчёт. Когда время истечёт, сохранённые ответы будут сданы
                  автоматически.
                </p>
              )}
              <div>
                <Button variant="primary" disabled={busy} onClick={() => void start()}>
                  Начать тест
                </Button>
              </div>
            </>
          ) : (
            <p>Начать тест сейчас нельзя.</p>
          )}
        </div>
      )}
      {attempt && (
        <div className="grid gap-2">
          {submitted ? (
            <>
              <p role="status">
                Тест сдан.
                {pending > 0 && " Ответы, которые не успели сохраниться, не вошли в сдачу."}
              </p>
              {result ? (
                <div className="grid gap-1 rounded-xl bg-secondary/60 p-3">
                  <b>
                    Результат: {result.points} из {result.maximum_points}
                  </b>
                  {result.comment && (
                    <p className="whitespace-pre-wrap break-words">{result.comment}</p>
                  )}
                </div>
              ) : (
                <div>
                  <p>Результат появится после публикации преподавателем.</p>
                  <Button size="sm" onClick={() => void reload()}>
                    Обновить результат
                  </Button>
                </div>
              )}
            </>
          ) : expired ? (
            <div className="flex flex-wrap gap-2 items-center">
              <p>Время вышло. Проверяем состояние сдачи.</p>
              <Button size="sm" onClick={() => void reload()}>
                Обновить
              </Button>
            </div>
          ) : timeLeft !== null ? (
            <p>
              Осталось {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
            </p>
          ) : null}
          {deadlinePassed && !submitted && <p>Срок сдачи истёк.</p>}
        </div>
      )}
      <WorkContent
        item={item}
        files={files}
        workId={workId}
        cardId={card_id}
        questionOrder={attempt?.question_order}
        renderFeedback={
          result
            ? (question) => {
                const key = result.keys[question.id];
                return (
                  <div className="grid gap-1 rounded-lg bg-secondary/60 p-2 text-sm">
                    <p className="font-bold">Баллы: {result.question_points[question.id] ?? 0}</p>
                    {key && key.correct_indices.length > 0 && (
                      <p>
                        Правильный ответ:{" "}
                        {key.correct_indices.map((index) => question.options[index]).join(", ")}
                      </p>
                    )}
                    {key?.answer_key && (
                      <p className="whitespace-pre-line">Ответ {key.answer_key}</p>
                    )}
                    {key?.comment && <p className="whitespace-pre-wrap">{key.comment}</p>}
                    {key?.explanation && <RichText value={key.explanation} />}
                  </div>
                );
              }
            : undefined
        }
        renderAnswer={
          attempt && !item.paper
            ? (question, index) => {
                const saved = attempt.answers[question.id] ?? null;
                const pendingAnswer = draft[question.id];
                const value = submitted || pendingAnswer === undefined ? saved : pendingAnswer;
                return (
                  <fieldset disabled={busy || !canEdit || confirm} className="min-w-0 border-0 p-0">
                    <AnswerField
                      question={question}
                      index={index}
                      value={value}
                      onChange={(value) =>
                        setDraft((current) => ({ ...current, [question.id]: value }))
                      }
                    />
                  </fieldset>
                );
              }
            : undefined
        }
      />
      {attempt && canEdit && (
        <div className="grid gap-2">
          <p role="status" className="text-sm text-muted-foreground">
            {busy
              ? "Сохраняем ответы…"
              : pending
                ? "Есть несохранённые ответы"
                : "Ответы сохранены"}
          </p>
          {confirm && <p>Сдать тест? Пропущенные вопросы останутся без ответа.</p>}
          <div className="flex flex-wrap gap-2">
            {confirm ? (
              <>
                <Button
                  variant="primary"
                  disabled={busy || versionConflict}
                  onClick={() => void save(true)}
                >
                  Подтвердить сдачу
                </Button>
                <Button disabled={busy} onClick={() => setConfirm(false)}>
                  Продолжить тест
                </Button>
              </>
            ) : (
              <>
                <Button disabled={!pending || busy || versionConflict} onClick={() => void save()}>
                  Сохранить ответы
                </Button>
                <Button
                  variant="primary"
                  disabled={busy || versionConflict}
                  onClick={() => setConfirm(true)}
                >
                  Сдать тест
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {versionConflict && (
        <Button
          onClick={async () => {
            await reload();
            setVersionConflict(false);
            setError("");
          }}
        >
          Загрузить сохранённую версию
        </Button>
      )}
    </section>
  );
}
