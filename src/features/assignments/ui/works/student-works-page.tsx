import { useCallback, useState } from "react";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { useSearch } from "@/app/router";
import styles from "@/features/learner/assignments/study.module.css";
import { worksApi } from "../../api/works";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { StudentTest } from "./student-test";
import { WorkContent } from "./work-content";
import { workStatus } from "./model";

export function StudentWorksPage({
  cardId,
  initialWorkId,
  focusedItem,
  timezone,
}: {
  timezone?: string;
  focusedItem?: string;
  cardId: string;
  initialWorkId?: string;
}) {
  return (
    <StudentWorks
      key={`${cardId}:${initialWorkId ?? ""}`}
      cardId={cardId}
      initialWorkId={initialWorkId}
      timezone={timezone}
      focusedItem={focusedItem}
    />
  );
}

function StudentWorks({
  cardId,
  initialWorkId,
  focusedItem,
  timezone,
}: {
  timezone?: string;
  cardId: string;
  initialWorkId?: string;
  focusedItem?: string;
}) {
  const search = useSearch();
  const focused = focusedItem !== undefined;
  const [now] = useState(() => Date.now());
  const [workId, setWorkId] = useState<string | null>(initialWorkId ?? null);
  const list = useSessionQuery(
    keys.studentWorks(cardId),
    (signal) => worksApi.studentList(cardId, signal),
    !focused,
  );
  const detailQuery = useSessionQuery(
    keys.studentWork(cardId, workId ?? ""),
    (signal) => worksApi.studentDetail(cardId, workId ?? "", signal),
    workId !== null,
  );
  const { refetch } = detailQuery;
  const reload = useCallback(() => refetch(), [refetch]);
  const rows = focused ? undefined : list.data?.filter((w) => !w.library_only);
  const detail = workId ? detailQuery.data : undefined;
  const queryError = (focused ? null : list.error) ?? (workId ? detailQuery.error : null);
  const error = queryError ? describeError(queryError) : "";
  const busy = workId !== null && detailQuery.isPending;
  const tests = detail?.items?.filter((i) => i.test) ?? [];
  const selected =
    tests.find((t) => t.id === focusedItem) ??
    tests.find((t) => t.attempt?.submitted_at && !t.result) ??
    tests[0];
  const date = (iso: string) =>
    new Date(iso).toLocaleString("ru-RU", {
      timeZone: timezone,
      dateStyle: "long",
      timeStyle: "short",
    });
  return (
    <section className={focused ? styles.work : "grid gap-3 rounded-2xl border bg-card p-4"}>
      {!focused && <h2 className="text-xl font-bold">Учебные работы</h2>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            onClick={() => {
              if (!focused) void list.refetch();
              if (workId) void detailQuery.refetch();
            }}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {!focused && !rows && !error && <p role="status">Загружаем работы…</p>}
      {rows?.length === 0 && <p>Работ пока нет.</p>}
      {rows?.map((item) => (
        <div key={item.id} className="grid gap-1 rounded-xl border p-3">
          <b>{item.title}</b>
          <span>
            {item.tests_published
              ? "Есть результат"
              : item.tests_submitted
                ? "На проверке"
                : item.content_visible
                  ? workStatus(item, now)
                  : "Ещё не открыта"}
            {item.archived && " (карточка в архиве)"}
          </span>
          <div>
            <Button disabled={busy} onClick={() => setWorkId(item.id)}>
              Открыть работу
            </Button>
          </div>
        </div>
      ))}
      {busy && <p role="status">Загружаем содержание…</p>}
      {detail && (
        <section className={focused ? styles.work : "grid gap-3 rounded-xl border p-3"}>
          {(!focused || !selected) && <h1>{detail.title}</h1>}
          {(!selected?.attempt || !focused) && (
            <p className={styles.deadline}>
              {!detail.content_visible && "Откроется " + date(detail.opens_at) + ". "}
              {detail.due_at
                ? "Сдать до " +
                  date(detail.due_at) +
                  (detail.allow_late ? ". Можно сдать позже." : ". Позже сдать нельзя.")
                : "Без срока"}
            </p>
          )}
          {focused && tests.length > 1 && (
            <nav aria-label="Тесты работы" className={styles.numbers}>
              {tests.map((t, i) => {
                const params = new URLSearchParams(search);
                params.set("item", t.id);
                return (
                  <CabinetLink
                    key={t.id}
                    href={"?" + params}
                    aria-current={t === selected ? "page" : undefined}
                  >
                    {i + 1}. {t.test?.title}
                  </CabinetLink>
                );
              })}
            </nav>
          )}
          {!detail.content_visible ? (
            <p>Содержимое ещё недоступно.</p>
          ) : (
            detail.items
              ?.filter((item) => !focused || !item.test || item === selected)
              .sort((a, b) => Number(b.id === focusedItem) - Number(a.id === focusedItem))
              .map((item) =>
                item.test ? (
                  <StudentTest
                    key={`${detail.id}:${item.id}`}
                    focused={focused}
                    item={item}
                    work={detail}
                    files={detail.files}
                    reload={reload}
                  />
                ) : (
                  <WorkContent
                    key={`${detail.id}:${item.id}`}
                    item={item}
                    files={detail.files}
                    workId={detail.id}
                    cardId={cardId}
                  />
                ),
              )
          )}
          {!focused && (
            <div>
              <Button onClick={() => setWorkId(null)}>Закрыть</Button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
