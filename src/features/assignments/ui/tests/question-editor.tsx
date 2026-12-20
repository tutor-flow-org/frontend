import { sourceLabel } from "./exam-selection";
import { DESCRIPTION_LIMIT } from "../limits";
import { useState, type ReactNode } from "react";
import { agentLabel } from "../agent-label";
import { studyApi, agentError } from "../../api/study";
import { RichText } from "../rich-text";
import { MAX_QUESTIONS, questionSpec } from "./model";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import type { AnswerType, QuestionSpec } from "../../api/interactive-tests";
import { Button } from "../../../../shared/cabinet/ui/button";
import {
  answerLabels,
  changeAnswerType,
  isChoice,
  MAX_OPTIONS,
  MAX_POINTS,
  questionReady,
  removeOption,
  toggleCorrect,
} from "./model";

import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";

export function QuestionEditor({
  spec,
  index,
  count,
  onChange,
  onMove,
  onCopy,
  onRemove,
  onReplacing,
  compact = false,
  saveToBank,
  saving,
}: {
  spec: QuestionSpec;
  index: number;
  count: number;
  onChange: (spec: QuestionSpec) => void;
  onMove: (direction: -1 | 1) => void;
  onCopy: () => void;
  onRemove: () => void;
  compact?: boolean;
  saveToBank?: ReactNode;
  saving?: boolean;
  onReplacing?: (busy: boolean) => void;
}) {
  const [editing, setEditing] = useState(() => !compact || !questionReady(spec));
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState("");
  async function replace() {
    setReplacing(true);
    onReplacing?.(true);
    setError("");
    try {
      const [candidate] = await studyApi.prepare({
        mode: "replace",
        assignment_ids: [],
        original: spec,
      });
      if (candidate) onChange(questionSpec(candidate));
      else setError("Нет замены. Попробуйте ещё раз.");
    } catch (e) {
      setError(agentError(e));
    } finally {
      setReplacing(false);
      onReplacing?.(false);
    }
  }
  const patch = (change: Partial<QuestionSpec>) => onChange({ ...spec, ...change });
  return (
    <fieldset disabled={replacing} className="grid min-w-0 gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 flex items-center gap-2 text-sm font-bold">
          <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
            {index + 1}
          </span>
          {answerLabels[spec.answer_type]}
        </h3>
        <span className="text-xs text-muted-foreground">
          {questionReady(spec) ? "Баллов " + spec.points : "Не завершён"}
        </span>
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            size="sm"
            icon={ArrowUp}
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Переместить вопрос ${index + 1} вверх`}
          />
          <Button
            type="button"
            size="sm"
            icon={ArrowDown}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
            aria-label={`Переместить вопрос ${index + 1} вниз`}
          />
          <Button
            type="button"
            size="sm"
            icon={Copy}
            disabled={count >= MAX_QUESTIONS}
            onClick={onCopy}
            aria-label={`Копировать вопрос ${index + 1}`}
          />
          <Button
            type="button"
            size="sm"
            icon={Trash2}
            onClick={onRemove}
            aria-label={`Удалить вопрос ${index + 1}`}
          />
        </div>
      </div>
      {!editing ? (
        <div className="grid min-w-0 gap-2 text-sm">
          <RichText value={spec.text} />
          {spec.links.map((link, i) => (
            <span key={i}>{link}</span>
          ))}
          {spec.file_ids.length > 0 && <span>Вложений {spec.file_ids.length}</span>}
          {spec.options.map((option, i) => (
            <div
              key={i}
              className={
                spec.correct_indices.includes(i)
                  ? "rounded-lg bg-accent px-2 py-1 font-bold"
                  : "px-2"
              }
            >
              {i + 1}. {option} {spec.correct_indices.includes(i) && "✓"}
            </div>
          ))}
          {spec.answer_key && (
            <span className="font-bold">
              Ответ{" "}
              {spec.answer_type === "short"
                ? spec.answer_key.split(/\r?\n/).filter(Boolean).join(" или ")
                : spec.answer_key}
            </span>
          )}
        </div>
      ) : (
        <>
          <label className={labelClass}>
            Условие
            <textarea
              className={inputClass}
              rows={4}
              maxLength={100000}
              value={spec.text}
              onChange={(e) => patch({ text: e.target.value })}
              placeholder="Запишите вопрос, формулу или условие"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <label className={labelClass}>
              Тип ответа
              <select
                className={inputClass}
                value={spec.answer_type}
                onChange={(e) => onChange(changeAnswerType(spec, e.target.value as AnswerType))}
              >
                {Object.entries(answerLabels).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Баллы
              <input
                className={inputClass}
                type="number"
                min={0}
                max={MAX_POINTS}
                step={1}
                value={spec.points}
                onChange={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isInteger(n) && n >= 0 && n <= MAX_POINTS) patch({ points: n });
                }}
              />
            </label>
          </div>
          {isChoice(spec.answer_type) ? (
            <fieldset className="m-0 grid min-w-0 gap-2 rounded-xl border p-3">
              <legend className="mb-2 text-sm font-bold">Варианты и правильный ответ</legend>
              <p className="m-0 text-xs text-muted-foreground">
                Отметьте правильные варианты. Полный балл начисляется за точное совпадение.
              </p>
              {spec.options.map((option, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type={spec.answer_type === "single" ? "radio" : "checkbox"}
                    name={`correct-${index}`}
                    checked={spec.correct_indices.includes(i)}
                    aria-label={`Вариант ${i + 1} правильный`}
                    onChange={() => patch(toggleCorrect(spec, i))}
                  />
                  <input
                    className={inputClass}
                    aria-label={`Вариант ${i + 1}`}
                    value={option}
                    maxLength={2000}
                    onChange={(e) =>
                      patch({
                        options: spec.options.map((value, j) => (j === i ? e.target.value : value)),
                      })
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    icon={Trash2}
                    onClick={() => onChange(removeOption(spec, i))}
                    aria-label={`Удалить вариант ${i + 1}`}
                  />
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  icon={Plus}
                  size="sm"
                  disabled={spec.options.length >= MAX_OPTIONS}
                  onClick={() => patch({ options: [...spec.options, ""] })}
                >
                  Добавить вариант
                </Button>
              </div>
              {spec.answer_type === "single" && spec.correct_indices.length > 0 && (
                <div>
                  <Button type="button" size="sm" onClick={() => patch({ correct_indices: [] })}>
                    Снять отметку
                  </Button>
                </div>
              )}
            </fieldset>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">
              {spec.answer_type === "short"
                ? "Укажите ключ для автоматической проверки. Без ключа ответ оценит преподаватель."
                : "Оцените решение по критериям перед публикацией."}
            </p>
          )}
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-bold">
              Дополнительные материалы и проверка
            </summary>
            <div className="mt-3 grid gap-3">
              <label className={labelClass}>
                Ссылки (по одной на строку)
                <textarea
                  className={inputClass}
                  rows={2}
                  value={spec.links.join("\n")}
                  onChange={(e) => patch({ links: e.target.value.split("\n") })}
                />
              </label>
              {spec.file_ids.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <p className="m-0 text-sm">Прикреплённые файлы: {spec.file_ids.length}</p>
                  <Button type="button" onClick={() => patch({ file_ids: [] })}>
                    Убрать файлы из вопроса
                  </Button>
                </div>
              )}
              <label className={labelClass}>
                Образец ответа или пояснение
                <textarea
                  className={inputClass}
                  maxLength={DESCRIPTION_LIMIT}
                  value={spec.explanation ?? ""}
                  onChange={(e) => patch({ explanation: e.target.value || null })}
                />
              </label>
              <label className={labelClass}>
                Личная заметка (только преподавателю)
                <textarea
                  className={inputClass}
                  maxLength={DESCRIPTION_LIMIT}
                  value={spec.private_note ?? ""}
                  onChange={(e) => patch({ private_note: e.target.value || null })}
                />
              </label>
            </div>
          </details>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Тема
              <input
                className={inputClass}
                maxLength={DESCRIPTION_LIMIT}
                value={spec.topic ?? ""}
                onChange={(e) => patch({ topic: e.target.value })}
              />
            </label>
            {!isChoice(spec.answer_type) && (
              <label className={labelClass}>
                {spec.answer_type === "short" ? "Ключ для автопроверки" : "Образец ответа"}
                <textarea
                  className={inputClass}
                  rows={2}
                  maxLength={DESCRIPTION_LIMIT}
                  value={spec.answer_key ?? ""}
                  onChange={(e) => patch({ answer_key: e.target.value || null })}
                />
                {spec.answer_type === "short" && (
                  <span className="text-xs font-medium text-muted-foreground">
                    Каждый допустимый ответ с новой строки. Регистр и лишние пробелы не важны. В
                    десятичных числах 1,5 и 1.5 равнозначны.
                  </span>
                )}
              </label>
            )}
            <label className={labelClass + " sm:col-span-2"}>
              Критерии оценки
              <textarea
                className={inputClass}
                maxLength={DESCRIPTION_LIMIT}
                value={spec.criteria ?? ""}
                onChange={(e) => patch({ criteria: e.target.value })}
              />
            </label>
          </div>
          {saveToBank}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {compact && (
          <Button
            type="button"
            size="sm"
            onClick={() => setEditing(!editing)}
            aria-expanded={editing}
          >
            {editing ? "Готово" : "Изменить"}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          disabled={saving || !spec.text.trim()}
          loading={replacing}
          onClick={() => void replace()}
        >
          Заменить вопрос ({agentLabel})
        </Button>
      </div>
      <span className="border-t pt-2 text-xs text-muted-foreground">
        {spec.source ? sourceLabel(spec.source) : "Добавлено вручную"}
      </span>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
