import { TITLE_LIMIT } from "../limits";
import { useState } from "react";
import { Plus, BookOpen, ClipboardList, FileDown, Send, Settings2 } from "lucide-react";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactive-tests";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeError } from "@/shared/api/client";
import { Button } from "@/shared/cabinet/ui/button";
import { QuestionEditor } from "./question-editor";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import {
  answerLabels,
  blankQuestion,
  MAX_QUESTIONS,
  MAX_TIME_SECONDS,
  moveQuestion,
  questionReady,
} from "./model";
import type { TestDraft } from "./use-test-draft";
import styles from "../tasks.module.css";

export type TestAction = "pdf" | "assign";
export function TestEditor({
  editor,
  onAction,
  assigned,
  onNew,
}: {
  editor: TestDraft;
  onAction: (mode: TestAction, test: InteractiveTest) => void;
  assigned?: number;
  onNew: () => void;
}) {
  const {
    draft,
    saved,
    dirty,
    busy,
    processing,
    saving,
    error,
    change,
    append,
    save,
    setProcessing,
  } = editor;
  const [notice, setNotice] = useState("");
  const [bankOpen, setBankOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const cache = useSessionCache();
  const bankQuery = useSessionQuery(
    keys.questionList(),
    (signal) => interactiveTestsApi.listQuestions("", signal),
    bankOpen,
  );
  const bank = bankQuery.data ?? [];
  const count = draft.items.length;
  const ready = dirty
    ? count > 0 && draft.items.every((item) => questionReady(item.spec))
    : saved?.ready;
  async function saveToBank(id: string, itemId: string) {
    setProcessing(true);
    setNotice("");
    try {
      await interactiveTestsApi.saveItemToBank(id, itemId);
      setNotice("Вопрос добавлен в личный банк.");
      await cache.invalidate(keys.questions);
    } catch (reason) {
      setNotice(describeError(reason));
    } finally {
      setProcessing(false);
    }
  }
  async function act(mode: TestAction) {
    if (!dirty && saved?.ready) {
      onAction(mode, saved);
      return;
    }
    setProcessing(true);
    try {
      const test = await save();
      if (test?.ready) onAction(mode, test);
    } finally {
      setProcessing(false);
    }
  }
  return (
    <section aria-label="Черновик задания" className={styles.draft + " " + styles.composePanel}>
      <header className={styles.panelTitle}>
        <span>
          <ClipboardList size={21} aria-hidden="true" />
        </span>
        <div>
          <h2>Черновик задания</h2>
          <p>
            Задач · {count} · Баллов ·{" "}
            {draft.items.reduce((sum, item) => sum + item.spec.points, 0)}
          </p>
        </div>
        {saved && (
          <Button size="sm" disabled={busy || dirty} onClick={onNew} icon={Plus}>
            Новая работа
          </Button>
        )}
      </header>
      <fieldset disabled={processing} className="m-0 grid min-w-0 gap-3 border-0 p-4 sm:p-5">
        <label className={labelClass}>
          Название
          <input
            className={inputClass}
            maxLength={TITLE_LIMIT}
            value={draft.title}
            placeholder="Например, Линейные уравнения"
            onChange={(event) => change({ ...draft, title: event.target.value })}
          />
        </label>
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer text-sm font-bold">
            <Settings2 className="mr-2 inline" size={16} aria-hidden="true" />
            Настройки теста
          </summary>
          <div className="mt-3 grid gap-3">
            <label className={labelClass}>
              Ограничение времени (секунды, необязательно)
              <input
                className={inputClass}
                type="number"
                min={1}
                max={MAX_TIME_SECONDS}
                step={1}
                value={draft.timeLimit}
                onChange={(e) => change({ ...draft, timeLimit: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.shuffle}
                onChange={(e) => change({ ...draft, shuffle: e.target.checked })}
              />
              Перемешивать вопросы
            </label>
          </div>
        </details>

        {!count && (
          <div className="rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            Здесь появятся задачи из материалов. Можно добавить вопрос вручную или выбрать из
            личного банка.
          </div>
        )}
        {draft.items.map((item, index) => (
          <QuestionEditor
            compact
            key={item.key}
            spec={item.spec}
            index={index}
            count={count}
            saving={saving}
            onReplacing={setProcessing}
            onChange={(spec) =>
              change({
                ...draft,
                items: draft.items.map((entry) =>
                  entry.key === item.key ? { ...entry, spec } : entry,
                ),
              })
            }
            onRemove={() =>
              change({ ...draft, items: draft.items.filter((entry) => entry.key !== item.key) })
            }
            onMove={(direction) =>
              change({ ...draft, items: moveQuestion(draft.items, index, direction) })
            }
            onCopy={() => append([item.spec])}
            saveToBank={
              saved &&
              item.id &&
              !dirty &&
              saved.items[index]?.ready && (
                <Button
                  icon={BookOpen}
                  size="sm"
                  disabled={busy}
                  onClick={() => void saveToBank(saved.id, item.id!)}
                >
                  Сохранить вопрос в банк
                </Button>
              )
            }
          />
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            icon={Plus}
            disabled={count >= MAX_QUESTIONS}
            onClick={() => append([blankQuestion()])}
          >
            Новый вопрос
          </Button>
          <Button icon={BookOpen} aria-expanded={bankOpen} onClick={() => setBankOpen(!bankOpen)}>
            {bankOpen ? "Скрыть банк" : "Из личного банка"}
          </Button>
        </div>
        {bankOpen && (
          <div className="grid gap-2 rounded-xl border p-3">
            <label className={labelClass}>
              Поиск вопросов
              <input
                className={inputClass}
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
              />
            </label>
            {bankQuery.isPending && <p role="status">Загружаем вопросы…</p>}
            {bankQuery.error && (
              <p role="alert">
                {describeError(bankQuery.error)}{" "}
                <Button onClick={() => void bankQuery.refetch()}>Повторить</Button>
              </p>
            )}
            {bankQuery.isSuccess && bank.length === 0 && (
              <p className="text-sm text-muted-foreground">
                В банке пока нет вопросов. Сохраните готовый вопрос из теста.
              </p>
            )}
            {bank
              .filter((item) =>
                item.title.toLocaleLowerCase().includes(bankSearch.toLocaleLowerCase()),
              )
              .map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary p-2"
                >
                  <span className="min-w-0 break-words text-sm font-bold">
                    {item.title} · {answerLabels[item.answer_type]}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={draft.items.length >= MAX_QUESTIONS}
                    onClick={() => append([item])}
                  >
                    Добавить
                  </Button>
                </div>
              ))}
          </div>
        )}
      </fieldset>
      <footer className={styles.composeActions}>
        {assigned !== undefined && !dirty && (
          <p role="status" className="m-0 rounded-xl bg-accent p-3 text-sm font-bold">
            Работа назначена. Получателей: {assigned}.
          </p>
        )}
        {notice && (
          <p role="status" className="m-0 text-sm">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span role="status">
            {saving
              ? "Сохраняем…"
              : error
                ? "Не сохранено"
                : dirty
                  ? "Есть изменения"
                  : saved
                    ? "Сохранено"
                    : "Автосохранение после ввода"}
          </span>
          {dirty && !saving && (
            <Button disabled={busy} size="sm" onClick={() => void save()}>
              {error ? "Повторить сохранение" : "Сохранить"}
            </Button>
          )}
        </div>
        {count > 0 && !ready && (
          <p className="m-0 text-sm">Чтобы назначить работу, заполните все вопросы.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            className="min-h-11 grow"
            icon={Send}
            disabled={busy || !ready}
            onClick={() => void act("assign")}
          >
            Назначить
          </Button>
          <Button
            className="min-h-11 grow"
            title="Просмотр ученика и печать"
            icon={FileDown}
            disabled={busy || !ready}
            onClick={() => void act("pdf")}
          >
            PDF
          </Button>
        </div>
      </footer>
    </section>
  );
}
