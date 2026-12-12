import { Send } from "lucide-react";
import { FeatureSoon } from "../../../../shared/cabinet/ui/feature-soon";
import { useState } from "react";
import { worksApi } from "../../api/works";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { describeError } from "../../../../shared/api/client";
import { Button } from "../../../../shared/cabinet/ui/button";
import { WorkContent } from "./work-content";
import { workStatus } from "./model";

export function StudentWorksPage({ cardId }: { cardId: string }) {
  return <StudentWorks key={cardId} cardId={cardId} />;
}

function StudentWorks({ cardId }: { cardId: string }) {
  const [now] = useState(() => Date.now());
  const [workId, setWorkId] = useState<string | null>(null);
  const list = useSessionQuery(keys.studentWorks(cardId), (signal) =>
    worksApi.studentList(cardId, signal),
  );
  const detailQuery = useSessionQuery(
    keys.studentWork(cardId, workId ?? ""),
    (signal) => worksApi.studentDetail(cardId, workId ?? "", signal),
    workId !== null,
  );
  const rows = list.data;
  const detail = workId ? detailQuery.data : undefined;
  const queryError = list.error ?? (workId ? detailQuery.error : null);
  const error = queryError ? describeError(queryError) : "";
  const busy = workId !== null && detailQuery.isPending;
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-4">
      <h2 className="text-xl font-bold">Учебные работы</h2>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Button
            onClick={() => {
              void list.refetch();
              if (workId) void detailQuery.refetch();
            }}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {!rows && !error && <p role="status">Загружаем работы…</p>}
      {rows?.length === 0 && <p>Работ пока нет.</p>}
      {rows?.map((item) => (
        <div key={item.id} className="grid gap-1 rounded-xl border p-3">
          <b>{item.title}</b>
          <span>
            {item.content_visible ? workStatus(item, now) : "Ещё не открыта"}
            {item.archived && " · Карточка в архиве"}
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
            Открытие: {new Date(detail.opens_at).toLocaleString("ru-RU")} · Срок:{" "}
            {detail.due_at ? new Date(detail.due_at).toLocaleString("ru-RU") : "без срока"}
          </p>
          <p>{detail.allow_late ? "Поздняя сдача разрешена" : "Поздняя сдача запрещена"}</p>
          {!detail.content_visible ? (
            <p>Содержимое ещё недоступно.</p>
          ) : (
            detail.items?.map((item) => (
              <WorkContent
                key={item.id}
                item={item}
                files={detail.files}
                workId={detail.id}
                cardId={cardId}
              />
            ))
          )}
          {detail.content_visible && !detail.cancelled_at && !detail.archived && (
            <FeatureSoon
              icon={Send}
              title="Отправка ответов"
              description="Сейчас доступны условия и вложения работы. Сохранение ответов и сдача через кабинет появятся после подключения этого сценария."
              action="Сдать работу"
            />
          )}
          <div>
            <Button onClick={() => setWorkId(null)}>Закрыть</Button>
          </div>
        </section>
      )}
    </section>
  );
}
