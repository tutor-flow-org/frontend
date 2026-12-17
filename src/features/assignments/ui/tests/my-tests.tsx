import { lazy, Suspense, useState } from "react";
import { ClipboardList, Copy, Ellipsis, FileDown, Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetDetails } from "@/shared/cabinet/cabinet-details";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/ui/kit/dropdown-menu";
import { teacherRoutes } from "@/config/routes";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { describeError } from "@/shared/api/client";
import { studentsApi } from "@/features/students/api/students";
import { interactiveTestsApi, type InteractiveTest } from "../../api/interactive-tests";
import { worksApi } from "../../api/works";
import { MaterialLibrary } from "../material-library";
import type { TestAction } from "./test-editor";
import type { TestDraft } from "./use-test-draft";
const QuestionBank = lazy(() =>
  import("./question-bank").then((m) => ({ default: m.QuestionBank })),
);

function IssuedWorks() {
  const works = useSessionQuery(keys.workList(), (signal) => worksApi.list({}, signal));
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  if (works.error || cards.error)
    return (
      <div role="alert">
        Не удалось загрузить историю.{" "}
        <Button
          onClick={() => {
            void works.refetch();
            void cards.refetch();
          }}
        >
          Повторить
        </Button>
      </div>
    );
  if (!works.data || !cards.data) return <p role="status">Загружаем работы…</p>;
  const names = new Map(cards.data.map((c) => [c.id, c.name]));
  if (!works.data.length) return <p>Пока нет назначений.</p>;
  return (
    <ul className="m-0 grid list-none divide-y p-0">
      {works.data.map((work) => {
        const submitted = work.progress?.some((t) => t.submitted_at);
        const published = work.progress?.some((t) => t.published_at);
        return (
          <li
            key={work.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <div>
              <b>{work.title}</b>
              <p className="m-0 text-muted-foreground">
                {names.get(work.card_id) ?? "Ученик"} ·{" "}
                {work.cancelled_at
                  ? "Отменена"
                  : published
                    ? "Результат опубликован"
                    : submitted
                      ? "На проверке"
                      : "Назначена"}
              </p>
            </div>
            {submitted && (
              <CabinetLink
                className="font-bold text-primary"
                href={teacherRoutes.review + "?work=" + work.id}
              >
                {published ? "Результаты" : "Проверить"}
              </CabinetLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function MyTests({
  editor,
  onEdit,
  onAction,
  delivery,
  onMaterial,
}: {
  editor: TestDraft;
  onEdit: (test: InteractiveTest | null) => void;
  onAction: (mode: TestAction, test: InteractiveTest) => void;
  delivery: { id: string; version: string; count: number } | null;
  onMaterial: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const cache = useSessionCache();
  const list = useSessionQuery(keys.testList(query), (signal) =>
    interactiveTestsApi.list(query, signal),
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
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Поиск по названию"
          className={inputClass + " sm:max-w-sm"}
          placeholder="Поиск по названию"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <CabinetLink className="font-bold text-sm text-primary" href={teacherRoutes.works}>
          Назначенные работы
        </CabinetLink>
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
      {list.data?.length === 0 && (
        <p className="rounded-2xl border border-dashed bg-card p-6 text-center">
          {query
            ? "Ничего не найдено. Измените запрос."
            : "Здесь появятся работы с вкладки «Собрать»."}
        </p>
      )}
      <ul className="m-0 grid min-w-0 list-none gap-3 p-0">
        {list.data?.map((test) => {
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
          return (
            <li
              key={test.id}
              className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border bg-card p-4"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <ClipboardList aria-hidden="true" size={20} />
              </span>
              <div className="min-w-0 flex-1 basis-44">
                <button
                  className="cursor-pointer border-0 bg-transparent p-0 text-left font-extrabold hover:text-primary"
                  disabled={locked || (!current && editor.dirty)}
                  onClick={edit}
                >
                  {test.title}
                </button>
                <p className="m-0 mt-1 text-sm text-muted-foreground">
                  {stale ? "Есть несохранённые изменения" : test.ready ? "Готово" : "Черновик"} ·
                  Задач: {test.items.length} · Баллов:{" "}
                  {test.items.reduce((sum, q) => sum + q.points, 0)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  className="min-h-10"
                  variant="primary"
                  icon={Send}
                  disabled={locked || !test.ready || stale}
                  onClick={() => onAction("assign", test)}
                >
                  Назначить
                </Button>
                <Button
                  size="sm"
                  className="min-h-10"
                  icon={FileDown}
                  disabled={locked || !test.ready || stale}
                  onClick={() => onAction("pdf", test)}
                >
                  PDF
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      disabled={locked}
                      className="size-10 p-0"
                      icon={Ellipsis}
                      aria-label={"Действия · " + test.title}
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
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
              {delivery?.id === test.id && delivery.version === test.content_version && !stale && (
                <p role="status" className="m-0 w-full rounded-xl bg-accent p-3 text-sm font-bold">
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
      <div>
        <CabinetDetails title="Выданные работы и результаты">
          <IssuedWorks />
        </CabinetDetails>
        <CabinetDetails title="Мои материалы и коллекции">
          <MaterialLibrary onSelect={(m) => onMaterial(m.id)} />
        </CabinetDetails>
        <CabinetDetails title="Личный банк вопросов">
          <Suspense fallback={<p role="status">Загружаем…</p>}>
            <QuestionBank />
          </Suspense>
        </CabinetDetails>
      </div>
    </div>
  );
}
