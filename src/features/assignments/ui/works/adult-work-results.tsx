import { describeError } from "../../../../shared/api/client";
import { useSessionQuery } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { Button } from "../../../../shared/cabinet/ui/button";
import { worksApi } from "../../api/works";

export function AdultWorkResults({ cardId, workId }: { cardId: string; workId?: string }) {
  const results = useSessionQuery(keys.adultWorkResults(cardId), (signal) =>
    worksApi.adultResults(cardId, signal),
  );
  const visible = workId ? results.data?.filter((work) => work.id === workId) : results.data;
  return (
    <section className="grid gap-3 rounded-2xl border bg-card p-4">
      <h2 className="text-xl font-bold">Результаты работ</h2>
      {results.isPending && <p role="status">Загружаем результаты…</p>}
      {results.error && (
        <div role="alert">
          <p>{describeError(results.error)}</p>
          <Button onClick={() => void results.refetch()}>Повторить загрузку</Button>
        </div>
      )}
      {visible?.length === 0 && (
        <p>{workId ? "Этот результат недоступен." : "Опубликованных результатов пока нет."}</p>
      )}
      {visible?.map((work) => (
        <div key={work.id} className="grid gap-2 rounded-xl border p-3">
          <h3 className="font-bold">{work.title}</h3>
          {work.results.map((result, index) => (
            <div key={index} className="grid gap-1 text-sm">
              <p>
                {result.title} · {result.points} из {result.maximum_points}
              </p>
              {result.comment && (
                <p className="whitespace-pre-wrap break-words">{result.comment}</p>
              )}
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
