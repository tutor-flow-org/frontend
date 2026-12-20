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
import { useSession } from "@/shared/cabinet/session/session-context";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import { localTime, workStatus } from "../works/model";
import { MaterialLibrary } from "../material-library";
import type { TestAction } from "./test-editor";
import type { TestDraft } from "./use-test-draft";
const QuestionBank = lazy(() =>
  import("./question-bank").then((m) => ({ default: m.QuestionBank })),
);

export function IssuedWorks() {
  const [query, setQuery] = useState("");
  const { timezone } = useSession();
  const { instant } = useZonedNow(timezone);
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
  const term = query.trim().toLocaleLowerCase("ru");
  const rows = works.data
    .filter((work) =>
      [work.title, names.get(work.card_id)].join(" ").toLocaleLowerCase("ru").includes(term),
    )
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return (
    <section className="grid gap-4 [overflow-wrap:anywhere]" aria-label="Выданные работы">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          className={inputClass + " sm:max-w-sm"}
          placeholder="Работа или ученик"
          aria-label="Работа или ученик"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <CabinetLink className="text-sm font-bold text-primary" href={teacherRoutes.works}>
          Управление выдачами
        </CabinetLink>
      </div>
      {!rows.length ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border bg-card p-8 text-center">
          <ClipboardList className="text-primary" aria-hidden="true" />
          <h2 className="m-0 text-xl font-extrabold">
            {term ? "Совпадений нет" : "Выданных работ пока нет"}
          </h2>
          {!term && (
            <CabinetLink className="font-bold text-primary" href={teacherRoutes.tasksBank}>
              Собрать из банка заданий
            </CabinetLink>
          )}
        </div>
      ) : (
        <ul className="m-0 grid min-w-0 list-none divide-y rounded-2xl border bg-card px-4 sm:px-5">
          {rows.map((work) => {
            const pending = work.progress?.some((test) => test.submitted_at && !test.published_at);
            const published = work.progress?.some((test) => test.published_at);
            const review = !work.cancelled_at && (pending || published);
            const status = review
              ? pending
                ? "На проверке"
                : "Опубликовано"
              : workStatus(work, instant);
            return (
              <li
                key={work.id}
                className="grid items-center gap-3 py-4 text-sm sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
              >
                <div>
                  <h3 className="m-0 text-base font-extrabold">{work.title}</h3>
                  <b className="text-muted-foreground">{names.get(work.card_id) ?? "Ученик"}</b>
                </div>
                <span className="text-muted-foreground">
                  {work.due_at ? "До " + localTime(work.due_at, timezone) : "Без срока"}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold">
                    {status}
                  </span>
                  <CabinetLink
                    className="font-bold text-primary"
                    href={
                      (review ? teacherRoutes.review : teacherRoutes.works) +
                      "?work=" +
                      encodeURIComponent(work.id)
                    }
                  >
                    {review ? (pending ? "Проверить" : "Результаты") : "Открыть"}
                  </CabinetLink>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function MyTests({
  materials,
  editor,
  onEdit,
  onAction,
  delivery,
  onMaterial,
}: {
  materials: boolean;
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
            : "Здесь появятся ваши сохранённые работы."}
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
