import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { Check, Bookmark } from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import type { QuestionPreview, TestAnswer } from "@/features/assignments/api/works";
import styles from "./study.module.css";

export function DraftGuard({
  pending,
  saving,
  failed,
}: {
  pending: boolean;
  saving: boolean;
  failed: boolean;
}) {
  const dirty = pending || saving;
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (!dirty && blocker.state === "blocked") blocker.proceed();
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, blocker]);
  return blocker.state === "blocked" ? (
    <div className={styles.warning} role="status">
      {failed ? "Ответ не сохранён." : "Сохраняем ответы перед выходом…"}
      <Button onClick={() => blocker.reset()}>Остаться</Button>
      {failed && !saving && <Button onClick={() => blocker.proceed()}>Уйти без сохранения</Button>}
    </div>
  ) : null;
}
export function filled(value: TestAnswer | null | undefined) {
  return typeof value === "string" ? !!value.trim() : !!value?.length;
}
export function TestProgress({
  questions,
  current,
  marked,
  value,
  select,
}: {
  questions: QuestionPreview[];
  current: number;
  marked: string[];
  value: (id: string) => TestAnswer | null;
  select: (number: number) => void;
}) {
  const labels = questions.map((q) => q.exam_number);
  const unique = labels.every(Boolean) && new Set(labels).size === questions.length;
  return (
    <nav className={styles.numbers} aria-label="Вопросы теста">
      {questions.map((q, i) => {
        const flagged = marked.includes(q.id);
        const done = filled(value(q.id));
        return (
          <button
            type="button"
            key={q.id}
            aria-current={current === i ? "step" : undefined}
            aria-label={
              (unique ? "ЕГЭ № " + q.exam_number : "Вопрос " + (i + 1)) +
              (done ? ", ответ заполнен" : "") +
              (flagged ? ", отмечено" : "")
            }
            className={done ? styles.entered : undefined}
            onClick={() => select(i)}
          >
            {unique ? q.exam_number : i + 1}
            {flagged ? (
              <span className={styles.flag}>
                <Bookmark />
              </span>
            ) : done ? (
              <span className={styles.entered}>
                <Check />
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
