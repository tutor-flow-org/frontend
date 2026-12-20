import { lazy, Suspense, useState } from "react";
import {
  ChevronRight,
  FilePenLine,
  NotebookPen,
  Copy,
  Ellipsis,
  FileDown,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetDetails } from "@/shared/cabinet/cabinet-details";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/ui/kit/dropdown-menu";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeError } from "@/shared/api/client";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactive-tests";
import { MaterialLibrary } from "../material-library";
import { examCode } from "./exam-selection";
import s from "../shelf.module.css";
import type { TestAction } from "./test-editor";
import type { TestDraft } from "./use-test-draft";
const QuestionBank = lazy(() =>
  import("./question-bank").then((m) => ({ default: m.QuestionBank })),
);

export function MyTests({
  materials,
  query,
  onResume,
  editor,
  onEdit,
  onAction,
  delivery,
  onMaterial,
}: {
  materials: boolean;
  query: string;
  onResume: () => void;
  editor: TestDraft;
  onEdit: (test: InteractiveTest | null) => void;
  onAction: (mode: TestAction, test: InteractiveTest) => void;
  delivery: { id: string; version: string; count: number } | null;
  onMaterial: (id: string) => void;
}) {
  const cache = useSessionCache();
  const list = useSessionQuery(
    keys.testList(query),
    (signal) => interactiveTestsApi.list(query, signal),
    !materials,
  );

  const [error, setError] = useState("");
  const [remove, setRemove] = useState("");
  const locked = editor.busy;
  async function run(operation: () => Promise<void>) {
    if (locked) return;
    editor.setProcessing(true);
    setError("");
    try {
      await operation();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      editor.setProcessing(false);
    }
  }
  if (materials)
    return (
      <div className="grid gap-4">
        <h2 className="m-0 text-xl font-extrabold">Мои материалы</h2>
        <MaterialLibrary onSelect={(m) => onMaterial(m.id)} />
        <CabinetDetails title="Личный банк вопросов">
          <Suspense fallback={<p role="status">Загружаем…</p>}>
            <QuestionBank />
          </Suspense>
        </CabinetDetails>
      </div>
    );
  const currentTitle = editor.draft.title || "Черновик";
  const local =
    !editor.saved &&
    (editor.dirty || editor.draft.items.length > 0) &&
    currentTitle.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru"));
  const rows = list.data
    ?.slice()
    .sort((a, b) => Number(b.id === editor.saved?.id) - Number(a.id === editor.saved?.id));
  return (
    <section className={s.section}>
      <div className={s.line}>
        <h2>Продолжить работу</h2>
      </div>
      {list.isPending && <p role="status">Загружаем задания…</p>}
      {list.error && (
        <div role="alert">
          {describeError(list.error)} <Button onClick={() => void list.refetch()}>Повторить</Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!local && rows?.length === 0 && (
        <p className={s.empty}>
          {query
            ? "Ничего не найдено. Измените запрос."
            : "Здесь появятся ваши сохранённые работы."}
        </p>
      )}
      {(local || !!rows?.length) && (
        <div className={s.shelf}>
          <ul>
            {local && (
              <li>
                <button type="button" className={s.draft} onClick={onResume}>
                  <span className={s.icon} data-tone="teal">
                    <NotebookPen />
                  </span>
                  <span>
                    <strong>{currentTitle}</strong>
                    <small>
                      {editor.error ? "Не сохранено" : "Есть изменения"}, вопросов{" "}
                      {editor.draft.items.length}
                    </small>
                  </span>
                  <span className={s.tag} data-tone="teal">
                    Продолжить
                  </span>
                  <ChevronRight className={s.arrow} />
                </button>
              </li>
            )}
            {rows?.map((test) => {
              const current = test.id === editor.saved?.id;
              const stale = current && editor.dirty;
              const edit = () =>
                current
                  ? onEdit(test)
                  : void run(async () =>
                      onEdit(
                        await cache.fetch(keys.test(test.id), (signal) =>
                          interactiveTestsApi.get(test.id, signal),
                        ),
                      ),
                    );
              const selection = test.items.some((item) => examCode(item.source));
              const Icon = selection ? NotebookPen : FilePenLine;
              const tone = selection ? "teal" : "blue";
              return (
                <li key={test.id}>
                  <div className={s.draftLine}>
                    <button
                      type="button"
                      className={s.draft}
                      disabled={locked || (!current && editor.dirty)}
                      onClick={edit}
                    >
                      <span className={s.icon} data-tone={tone}>
                        <Icon />
                      </span>
                      <span>
                        <strong>{stale ? currentTitle : test.title}</strong>
                        <small>
                          {stale ? (editor.error ? "Не сохранено, " : "Есть изменения, ") : ""}
                          {stale ? "вопросов" : selection ? "В подборке" : "Вопросов"}{" "}
                          {stale ? editor.draft.items.length : test.items.length}
                        </small>
                      </span>
                      <span className={s.tag} data-tone={tone}>
                        Продолжить
                      </span>
                      <ChevronRight className={s.arrow} />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          disabled={locked}
                          className="size-10 border-0 bg-transparent p-0 text-muted-foreground shadow-none"
                          icon={Ellipsis}
                          aria-label={"Действия для " + test.title}
                        />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={!test.ready || stale}
                          onSelect={() => onAction("assign", test)}
                        >
                          <Send />
                          Назначить
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!test.ready || stale}
                          onSelect={() => onAction("pdf", test)}
                        >
                          <FileDown />
                          PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={!current && editor.dirty} onSelect={edit}>
                          <Pencil />
                          Изменить
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={editor.dirty}
                          onSelect={() =>
                            void run(async () => {
                              const copy = await interactiveTestsApi.copy(test.id);
                              await cache.invalidate(keys.testLists);
                              onEdit(copy);
                            })
                          }
                        >
                          <Copy />
                          Копировать
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={stale} onSelect={() => setRemove(test.id)}>
                          <Trash2 />
                          Удалить
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {delivery?.id === test.id &&
                    delivery.version === test.content_version &&
                    !stale && (
                      <p
                        role="status"
                        className="m-0 w-full rounded-xl bg-accent p-3 text-sm font-bold"
                      >
                        Работа назначена. Получателей: {delivery.count}.
                      </p>
                    )}
                  {remove === test.id && (
                    <div className="flex w-full flex-wrap items-center gap-2 border-t pt-3 text-sm">
                      Удалить из моих заданий? Выданные работы сохранятся.
                      <Button
                        disabled={locked || stale}
                        onClick={() =>
                          void run(async () => {
                            await interactiveTestsApi.remove(test.id);
                            if (current) onEdit(null);
                            setRemove("");
                            await cache.invalidate(keys.tests);
                          })
                        }
                      >
                        Да, удалить
                      </Button>
                      <Button disabled={locked} onClick={() => setRemove("")}>
                        Отмена
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
