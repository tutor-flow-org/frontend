import { TITLE_LIMIT } from "../limits";
import { lazy, Suspense, useRef, useState } from "react";
import { Files, FileText, FolderOpen, Sparkles, Upload, X } from "lucide-react";
import { env } from "@/config/env";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { describeError } from "@/shared/api/client";
import { keys } from "@/shared/api/query-keys";
import { Button, IconButton } from "@/shared/cabinet/ui/button";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
import { assignmentsApi } from "../../api/assignments";
import { studyApi, agentError } from "../../api/study";
import { blankQuestion, MAX_QUESTIONS } from "./model";
import type { TestDraft } from "./use-test-draft";
import styles from "../tasks.module.css";

const MaterialLibrary = lazy(() =>
  import("../material-library").then((m) => ({ default: m.MaterialLibrary })),
);
export const MAX_MATERIALS = 8;
type Mode = "extract" | "compose" | "manual";
type PendingFile = { file: File; uploadedId?: string };

export function Preparation({
  picker,
  setPicker,
  editor,
  selected,
  onSelect,
  onShowDraft,
}: {
  picker: boolean;
  setPicker: (open: boolean) => void;
  editor: TestDraft;
  selected: string[];
  onSelect: (ids: string[]) => void;
  onShowDraft: () => void;
}) {
  const materials = useSessionQuery(keys.materialList(), (signal) =>
    assignmentsApi.list("", "", signal),
  );
  const cache = useSessionCache();
  const fileInput = useRef<HTMLInputElement>(null);

  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [failure, setFailure] = useState<{ message: string; mode?: Mode } | null>(null);
  const [pending, setPending] = useState<PendingFile | null>(null);
  const chosen = selected.flatMap((id) => materials.data?.find((m) => m.id === id) ?? []);
  const matches = materials.data?.filter((m) =>
    m.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const count = editor.draft.items.length;
  const full = selected.length >= MAX_MATERIALS;
  const busy = editor.busy;
  function select(ids: string[]) {
    setFailure(null);
    setStatus("");
    onSelect(ids);
  }
  async function upload(job: PendingFile) {
    editor.setProcessing(true);
    setStatus("Загружаем файл…");
    setFailure(null);
    try {
      job.uploadedId ??= (await assignmentsApi.uploadFile(job.file)).id;
      const material = await assignmentsApi.create({
        title: Array.from(job.file.name).slice(0, TITLE_LIMIT).join(""),
        description: null,
        text: "",
        links: [],
        tags: [],
        collection_ids: [],
        file_ids: [job.uploadedId],
      });
      await cache.set(keys.materialList(), [
        material,
        ...(materials.data ?? []).filter((m) => m.id !== material.id),
      ]);
      void cache.invalidate(keys.materials);
      select([...selected, material.id]);
      setPending(null);
      setStatus("Файл сохранён в ваших материалах.");
    } catch (reason) {
      setPending(job);
      setStatus("");
      setFailure({ message: describeError(reason) });
    } finally {
      editor.setProcessing(false);
    }
  }
  async function generate(mode: Mode) {
    editor.setProcessing(true);
    setStatus("Готовим задачи…");
    setFailure(null);
    try {
      const questions =
        mode === "manual"
          ? chosen.map((m) => ({
              ...blankQuestion(),
              text: m.text,
              links: m.links,
              file_ids: m.files.map((f) => f.id),
              source: m.title,
            }))
          : await studyApi.prepare({ mode, assignment_ids: chosen.map((m) => m.id) });
      setStatus("");
      if (!questions.length)
        setFailure({ message: "Задачи не найдены. Проверьте материал или выберите другой." });
      else if (!editor.append(questions, chosen[0]?.title))
        setFailure({
          message: `В работе может быть до ${MAX_QUESTIONS} задач. Выберите меньше материалов.`,
        });
      else setStatus(`Добавлено в черновик: ${questions.length}.`);
    } catch (reason) {
      setStatus("");
      setFailure({ message: agentError(reason), mode });
    } finally {
      editor.setProcessing(false);
    }
  }
  return (
    <section className={styles.assistant + " " + styles.composePanel} aria-label="ИИ-помощник">
      <header className={styles.panelTitle}>
        <span>
          <Sparkles aria-hidden="true" size={21} />
        </span>
        <div>
          <h2>ИИ-помощник</h2>
          <p>Поможет собрать задачи из ваших материалов</p>
        </div>
      </header>
      <div className="grid min-w-0 gap-4 p-4 sm:p-5">
        {env.apiPreview && (
          <p className="m-0 rounded-xl bg-accent px-3 py-2 text-sm">
            <b>Демо-агент.</b> Показывает примеры ответов без распознавания файла.
          </p>
        )}
        <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0">
          <input
            hidden
            ref={fileInput}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            aria-label="Файл материала"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload({ file });
            }}
          />
          <button
            type="button"
            className={styles.upload}
            onClick={() => fileInput.current?.click()}
            disabled={full || !!pending || creating}
          >
            <Upload aria-hidden="true" size={22} />
            Загрузить файл<span>PDF, фото или текст</span>
          </button>
          {pending && (
            <div className="grid gap-2 text-sm">
              <strong>{pending.file.name}</strong>
              <div className="flex flex-wrap gap-2">
                <Button disabled={full} onClick={() => void upload(pending)}>
                  Повторить загрузку
                </Button>
                <Button
                  onClick={() => {
                    setPending(null);
                    setFailure(null);
                  }}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}
          <Button
            className="h-auto min-h-11 whitespace-normal"
            icon={FolderOpen}
            disabled={creating}
            aria-expanded={picker}
            onClick={() => setPicker(!picker)}
          >
            {picker ? "Скрыть материалы" : "Выбрать из моих материалов"}
          </Button>
          {materials.isPending ? (
            <p role="status">Загружаем материалы…</p>
          ) : materials.error ? (
            <div role="alert" className="grid gap-2 text-sm">
              {describeError(materials.error)}
              <Button onClick={() => void materials.refetch()}>
                Повторить загрузку материалов
              </Button>
            </div>
          ) : null}
          {picker && !creating && (
            <div className="grid min-w-0 gap-2">
              <input
                type="search"
                className={inputClass}
                aria-label="Поиск материалов"
                placeholder="Название материала"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="grid max-h-64 gap-1 overflow-y-auto p-1">
                {matches?.map((m) => (
                  <label
                    key={m.id}
                    className="flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 has-[:checked]:border-primary has-[:checked]:bg-accent"
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0"
                      aria-label={m.title}
                      checked={selected.includes(m.id)}
                      disabled={full && !selected.includes(m.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...selected, m.id]
                            : selected.filter((id) => id !== m.id),
                        )
                      }
                    />
                    <span className="min-w-0 text-sm">
                      <strong>{m.title}</strong>
                      <span className="line-clamp-2 text-muted-foreground">
                        {m.text || m.files.map((f) => f.filename).join(", ")}
                      </span>
                    </span>
                  </label>
                ))}
                {matches?.length === 0 && (
                  <p className="text-sm">
                    {query ? "Ничего не найдено. Измените запрос." : "Здесь пока нет материалов."}
                  </p>
                )}
              </div>
              <Button icon={FileText} disabled={full} onClick={() => setCreating(true)}>
                Добавить текст или материал
              </Button>
            </div>
          )}
          {creating && (
            <Suspense fallback={<p role="status">Открываем форму…</p>}>
              <MaterialLibrary
                onCancel={() => setCreating(false)}
                onSelect={(m) => {
                  select([...selected, m.id]);
                  setCreating(false);
                  setPicker(false);
                }}
              />
            </Suspense>
          )}
          {selected.length > chosen.length && materials.isSuccess && (
            <div role="alert" className="grid gap-2 text-sm">
              Материал больше недоступен.{" "}
              <Button onClick={() => select(chosen.map((m) => m.id))}>Убрать недоступные</Button>
            </div>
          )}
          {chosen.length > 0 && !creating && (
            <div className="grid gap-2 border-t pt-3">
              <b className="text-sm">
                Выбрано {chosen.length} из {MAX_MATERIALS}
              </b>
              {chosen.map((m) => (
                <div key={m.id} className="flex min-w-0 items-center gap-2 text-sm">
                  <FileText size={17} className="shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{m.title}</span>
                  <IconButton
                    icon={X}
                    label={"Убрать " + m.title}
                    onClick={() => select(selected.filter((id) => id !== m.id))}
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button
                  icon={Files}
                  className="min-h-11 grow"
                  onClick={() => void generate("extract")}
                >
                  Извлечь задачи
                </Button>
                <Button
                  icon={Sparkles}
                  className="min-h-11 grow"
                  onClick={() => void generate("compose")}
                >
                  Составить новые
                </Button>
              </div>
              <button
                type="button"
                className="min-h-9 cursor-pointer border-0 bg-transparent text-sm font-bold text-primary hover:underline"
                onClick={() => void generate("manual")}
              >
                Взять без изменений
              </button>
              {chosen.some((m) => m.files.length > 0) && (
                <p className="m-0 text-sm text-muted-foreground">
                  При добавлении без изменений ученик получит исходные файлы. Убедитесь, что в них
                  нет ключей.
                </p>
              )}
            </div>
          )}
        </fieldset>
        {status && (
          <p role="status" className="m-0 text-sm font-semibold">
            {status}
          </p>
        )}
        {failure && (
          <div role="alert" className="grid gap-2 text-sm text-destructive">
            {failure.message}
            {failure.mode && (
              <Button disabled={busy} onClick={() => void generate(failure.mode!)}>
                Повторить
              </Button>
            )}
          </div>
        )}
        <Button className={styles.jump} onClick={onShowDraft}>
          Открыть черновик · {count}
        </Button>
      </div>
    </section>
  );
}
