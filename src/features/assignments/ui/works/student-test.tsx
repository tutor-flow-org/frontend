import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ClipboardList,
  CloudCheck,
  NotebookPen,
} from "lucide-react";
import { ShortAnswer } from "@/features/learner/assignments/short-answer";
import { DraftGuard, TestProgress, filled } from "@/features/learner/assignments/test-progress";
import { formatError } from "@/features/learner/assignments/russian";
import { topics } from "../tests/exam-selection";
import styles from "@/features/learner/assignments/study.module.css";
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
  if (question.answer_type === "short")
    return (
      <ShortAnswer label={name} number={question.exam_number} value={text} onChange={onChange} />
    );
  return (
    <label className="grid gap-2">
      Ответ
      <textarea
        className={inputClass}
        rows={8}
        aria-label={name}
        value={text}
        maxLength={MAX_ANSWER_LENGTH}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function StudentTest({
  item,
  work,
  files,
  reload,
  focused = false,
}: {
  focused?: boolean;
  item: StudentItem;
  work: StudentWorkDetail;
  files: MaterialFile[];
  reload: () => Promise<unknown>;
}) {
  const [selected, select] = useState(0);
  const [marked, mark] = useState<string[]>([]);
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
  const all = item.test?.items ?? [];
  const byId = new Map(all.map((q) => [q.id, q]));
  const ordered = attempt ? attempt.question_order.flatMap((id) => byId.get(id) ?? []) : all;
  const index = Math.max(0, Math.min(selected, ordered.length - 1));
  const current = ordered[index];
  const paged = !!attempt && !item.paper && !!current;
  const valueOf = (id: string) =>
    !submitted && draft[id] !== undefined ? draft[id] : (attempt?.answers[id] ?? null);
  const missing = ordered.filter((q) => !filled(valueOf(q.id)));
  const invalidQuestions = ordered.filter((q) => {
    const value = valueOf(q.id);
    return (
      q.answer_type === "short" && typeof value === "string" && formatError(q.exam_number, value)
    );
  });
  const invalid = invalidQuestions[0];
  const hasSavable = Object.keys(draft).some((id) => !invalidQuestions.some((q) => q.id === id));
  const flagged = current && marked.includes(current.id);
  const exam = current?.exam_number;
  const heading = useRef<HTMLHeadingElement>(null);
  const go = (i: number) => {
    select(i);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
    setConfirm(false);
  };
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
      await cache.invalidate(keys.studentWorkLists);
      if (next.submitted_at) await cache.invalidate(keys.studentWorks(card_id), keys.works);
    },
    [cache, card_id, itemId, workId],
  );

  const recordError = (reason: unknown) => {
    setVersionConflict(reason instanceof ApiError && reason.code === "work_conflict");
    setError(describeWorkError(reason));
  };

  const save = useCallback(
    async (submit = false) => {
      if (!attempt || lock.current || !canEdit || (submit && invalid)) return;
      lock.current = true;
      setBusy(true);
      setError("");
      setVersionConflict(false);
      let next = attempt;
      try {
        const path = { card_id, work_id: workId, item_id: itemId };
        for (const [questionId, answer] of Object.entries(draft)) {
          if (typeof answer === "string") {
            const q = item.test?.items.find((q) => q.id === questionId);
            if (q?.answer_type === "short" && formatError(q.exam_number, answer)) continue;
          }
          next = await worksApi.saveTestAnswer(path, questionId, answer, next.revision);
          if (next.submitted_at) break;
          setDraft((current) => {
            if (current[questionId] !== answer) return current;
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
    [apply, attempt, canEdit, card_id, draft, itemId, workId, invalid, item.test],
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
    if (!canEdit || !attempt || !hasSavable || busy || error) return;
    const timer = window.setTimeout(() => void save(), 900);
    return () => window.clearTimeout(timer);
  }, [attempt, busy, canEdit, error, hasSavable, save]);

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
    <section className={styles.test} aria-label="Выполнение теста">
      {focused && (
        <DraftGuard pending={!!pending && canEdit} saving={busy} failed={!!error || !!invalid} />
      )}
      <div className={styles.head}>
        <div>
          <div className={styles.caption}>
            <b>
              {item.paper ? (
                <>
                  <NotebookPen size={15} />В тетради
                </>
              ) : (
                <>
                  <ClipboardList size={15} />
                  Тест
                </>
              )}
            </b>
            {exam ? "ЕГЭ по русскому языку" : work.title !== item.test?.title ? work.title : ""}
          </div>
          <h2 ref={heading} tabIndex={-1} aria-live="polite">
            {paged && exam ? "№ " + exam + " " + topics[exam - 1] : item.test?.title || work.title}
          </h2>
        </div>
        {paged && (
          <TestProgress
            questions={ordered}
            value={valueOf}
            current={index}
            marked={marked}
            select={go}
          />
        )}
      </div>
      <div className={styles.exercise}>
        <div className={styles.body}>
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
                      На тест отведено {Math.floor(timeLimit / 60)} мин {timeLimit % 60} с. После
                      начала пойдёт отсчёт. Когда время истечёт, сохранённые ответы будут сданы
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
            <div className="grid gap-2 empty:hidden">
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
          {paged && current && (
            <div className={styles.questionMeta}>
              <span>
                Вопрос {index + 1} из {ordered.length}
              </span>
              {canEdit && (
                <button
                  type="button"
                  aria-pressed={flagged}
                  onClick={() =>
                    mark(
                      flagged ? marked.filter((id) => id !== current.id) : [...marked, current.id],
                    )
                  }
                >
                  <Bookmark size={16} />
                  {flagged ? "Отмечено" : "Отметить на потом"}
                </button>
              )}
            </div>
          )}
          <WorkContent
            activeIndex={paged ? index : undefined}
            learnerView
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
                      <div className={styles.feedback}>
                        <p className="font-bold">
                          Баллы: {result.question_points[question.id] ?? 0}
                        </p>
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
                    const value = valueOf(question.id);
                    return (
                      <fieldset disabled={!canEdit || confirm} className="min-w-0 border-0 p-0">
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
        </div>
        {paged && (
          <div className={styles.foot}>
            {canEdit ? (
              <small role="status">
                <CloudCheck size={17} />
                {busy
                  ? "Сохраняем ответы…"
                  : pending
                    ? "Есть несохранённые ответы"
                    : "Ответы сохранены"}
              </small>
            ) : (
              <small>{result ? "Разбор работы" : submitted ? "Тест сдан" : "Просмотр"}</small>
            )}
            <div className={styles.actions}>
              {index > 0 && (
                <Button onClick={() => go(index - 1)}>
                  <ArrowLeft />
                  Назад
                </Button>
              )}
              {canEdit && !confirm && (
                <Button
                  variant={index === ordered.length - 1 ? "primary" : "default"}
                  disabled={busy || versionConflict || !!invalid}
                  onClick={() => setConfirm(true)}
                >
                  Сдать тест
                </Button>
              )}
              {index < ordered.length - 1 && (
                <Button variant="primary" onClick={() => go(index + 1)}>
                  Дальше <ArrowRight />
                </Button>
              )}
            </div>
          </div>
        )}
        {canEdit && invalid && invalid !== current && (
          <Button onClick={() => go(ordered.indexOf(invalid))}>
            Исправить формат ответа в вопросе {ordered.indexOf(invalid) + 1}
          </Button>
        )}
        {canEdit && confirm && (
          <div className={styles.confirm}>
            <b>Сдать тест?</b>
            <p>
              Заполнено {ordered.length - missing.length} из {ordered.length}.{" "}
              {missing.length > 0 && "Пропущенные вопросы останутся без ответа."}
            </p>
            {marked.length > 0 && (
              <p>
                Отмечено на потом —{" "}
                {ordered.flatMap((q, i) => (marked.includes(q.id) ? [i + 1] : [])).join(", ")} (по
                порядку вопросов).
              </p>
            )}
            <div className={styles.actions}>
              <Button disabled={busy} onClick={() => setConfirm(false)}>
                Продолжить тест
              </Button>
              <Button
                variant="primary"
                disabled={busy || versionConflict || !!invalid}
                onClick={() => void save(true)}
              >
                Подтвердить сдачу
              </Button>
            </div>
          </div>
        )}
        {error && (
          <div className={styles.warning} role="alert">
            {error}
            {pending > 0 && canEdit && !versionConflict && (
              <Button disabled={busy || !hasSavable} onClick={() => void save()}>
                Сохранить ответы
              </Button>
            )}
          </div>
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
      </div>
    </section>
  );
}
