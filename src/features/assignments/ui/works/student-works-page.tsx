import { useCallback, useState } from "react";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { studentRoutes } from "@/config/routes";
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
}: {
  focusedItem?: string;
  cardId: string;
  initialWorkId?: string;
}) {
  return (
    <StudentWorks
      key={`${cardId}:${initialWorkId ?? ""}`}
      cardId={cardId}
      initialWorkId={initialWorkId}
      focusedItem={focusedItem}
    />
  );
}

function StudentWorks({
  cardId,
  initialWorkId,
  focusedItem,
}: {
  cardId: string;
  initialWorkId?: string;
  focusedItem?: string;
}) {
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
  const rows = focused ? undefined : list.data;
  const detail = workId ? detailQuery.data : undefined;
  const queryError = (focused ? null : list.error) ?? (workId ? detailQuery.error : null);
  const error = queryError ? describeError(queryError) : "";
  const busy = workId !== null && detailQuery.isPending;
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-4">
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
        <section className="grid gap-3 rounded-xl border p-3">
          <h3 className="font-bold">{detail.title}</h3>
          <p>
            Открытие: {new Date(detail.opens_at).toLocaleString("ru-RU")}, срок:{" "}
            {detail.due_at ? new Date(detail.due_at).toLocaleString("ru-RU") : "без срока"}
          </p>
          <p>{detail.allow_late ? "Поздняя сдача разрешена" : "Поздняя сдача запрещена"}</p>
          {!detail.content_visible ? (
            <p>Содержимое ещё недоступно.</p>
          ) : (
            detail.items
              ?.slice()
              .sort((a, b) => Number(b.id === focusedItem) - Number(a.id === focusedItem))
              .map((item) =>
                item.test ? (
                  <StudentTest
                    key={`${detail.id}:${item.id}`}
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
          <div>
            {focused ? (
              <CabinetLink href={studentRoutes.home}>Вернуться на главную</CabinetLink>
            ) : (
              <Button onClick={() => setWorkId(null)}>Закрыть</Button>
            )}
          </div>
        </section>
      )}
    </section>
  );
}
