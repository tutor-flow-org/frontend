import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { Preparation } from "../../features/assignments/ui/tests/preparation";
import { StudyNavigation } from "../../features/assignments/ui/study-navigation";
import { PageHead } from "../../shared/cabinet/ui/page-head";
import { lazy, Suspense, useCallback, useState } from "react";
import { ClipboardList, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import {
  interactiveTestsApi,
  type InteractiveTest,
} from "../../features/assignments/api/interactive-tests";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { Button } from "../../shared/cabinet/ui/button";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import { RouteLoading } from "../../app/route-loading";

const QuestionBank = lazy(() =>
  import("../../features/assignments/ui/tests/question-bank").then((m) => ({
    default: m.QuestionBank,
  })),
);

const TestEditor = lazy(() =>
  import("../../features/assignments/ui/tests/test-editor").then((m) => ({
    default: m.TestEditor,
  })),
);

/** UC-012: личный конструктор тестов преподавателя. */
export function TestsPage() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<InteractiveTest | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const cache = useSessionCache();
  const list = useSessionQuery(keys.testList(query), (signal) =>
    interactiveTestsApi.list(query, signal),
  );
  const items = list.data ?? [];
  const loading = list.isPending;
  const error = commandError ?? (list.error ? describeError(list.error) : null);
  const refresh = async () => {
    setError(null);
    await cache.invalidate(keys.tests);
  };
  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setBusy(false);
    }
  };
  const onSaved = useCallback(
    (test: InteractiveTest) => {
      void cache.set(keys.test(test.id), test).then(() => cache.invalidate(keys.testLists));
    },
    [cache],
  );
  const open = (test: InteractiveTest) =>
    void run(async () =>
      setEditing(
        await cache.fetch(keys.test(test.id), (signal) => interactiveTestsApi.get(test.id, signal)),
      ),
    );
  const create = () =>
    void run(async () => {
      const test = await interactiveTestsApi.create({
        title: null,
        items: [],
        time_limit_seconds: null,
        shuffle: false,
      });
      setEditing(test);
      await refresh();
    });
  return (
    <section className="grid min-w-0 gap-4 pb-16 [overflow-wrap:anywhere]">
      <PageHead
        title="Подготовка работы"
        subtitle="Соберите задания вручную или из материалов. Одну версию можно выдать онлайн и на бумаге."
      />
      <StudyNavigation active="tests" />
      {editing ? (
        <Suspense fallback={<RouteLoading />}>
          <TestEditor
            key={editing.id}
            initial={editing}
            onSaved={onSaved}
            onClose={() => {
              setEditing(null);
              void refresh();
            }}
          />
        </Suspense>
      ) : (
        <section className="grid min-w-0 gap-4">
          <Preparation
            onReady={(test) => {
              onSaved(test);
              setEditing(test);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-xl font-extrabold">Мои тесты</h2>
            <Button icon={Plus} variant="primary" disabled={busy} onClick={create}>
              Новый тест
            </Button>
          </div>
          <label className={labelClass}>
            Поиск по названию
            <input
              className={inputClass}
              type="search"
              maxLength={120}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {loading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Загружаем тесты…
            </p>
          ) : !items.length && !error ? (
            <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
              <ClipboardList size={32} className="mx-auto mb-3 text-primary" />
              <h3 className="m-0 text-lg font-extrabold">
                {query ? "Ничего не найдено" : "Пока нет тестов"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {query ? "Измените поисковый запрос." : "Создайте первый тест и добавьте вопросы."}
              </p>
            </div>
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
              {items.map((item) => (
                <li key={item.id} className="grid gap-4 rounded-2xl border bg-card p-5 shadow-sm">
                  <div className="grid gap-2">
                    <h3 className="m-0 break-words text-lg font-bold">{item.title}</h3>
                    <p className="m-0 text-sm text-muted-foreground">
                      {item.ready ? "Готов к назначению" : "Черновик"} · Вопросов:{" "}
                      {item.items.length} · Баллов:{" "}
                      {item.items.reduce((sum, question) => sum + question.points, 0)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Button icon={Pencil} size="sm" disabled={busy} onClick={() => open(item)}>
                      Изменить
                    </Button>
                    <Button
                      icon={Copy}
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setEditing(await interactiveTestsApi.copy(item.id));
                          await refresh();
                        })
                      }
                    >
                      Копировать
                    </Button>
                    {confirmDelete === item.id ? (
                      <>
                        <span className="self-center text-xs font-bold text-destructive">
                          Удалить тест?
                        </span>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await interactiveTestsApi.remove(item.id);
                              setConfirmDelete(null);
                              await refresh();
                            })
                          }
                        >
                          Да, удалить
                        </Button>
                        <Button size="sm" disabled={busy} onClick={() => setConfirmDelete(null)}>
                          Отмена
                        </Button>
                      </>
                    ) : (
                      <Button
                        icon={Trash2}
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmDelete(item.id)}
                      >
                        Удалить
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {error && (
        <div className="grid gap-2 rounded-xl border border-destructive bg-card p-4">
          <p role="alert" className="m-0 text-sm text-destructive">
            {error}
          </p>
          <div>
            <Button disabled={busy} onClick={() => void refresh()}>
              Обновить список
            </Button>
          </div>
        </div>
      )}

      <CabinetDetails title="Подробнее: банк отдельных вопросов">
        <Suspense fallback={<RouteLoading />}>
          <QuestionBank />
        </Suspense>
      </CabinetDetails>
    </section>
  );
}
