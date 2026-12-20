import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useSearch } from "@/app/router";
import { teacherRoutes } from "@/config/routes";
import { keys } from "@/shared/api/query-keys";
import { useSessionQuery } from "@/shared/api/query";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { StatusPanel } from "@/shared/cabinet/ui/status-panel";
import { studentsApi } from "@/features/students/api/students";
import { worksApi, describeWorkError } from "@/features/assignments/api/works";
import { queue, link, submitted, type Stage } from "@/features/assignments/ui/review/model";
import { ReviewQueue } from "@/features/assignments/ui/review/queue";
import { ReviewEditor } from "@/features/assignments/ui/review/review-editor";

export function ReviewPage() {
  const params = new URLSearchParams(useSearch());
  const id = params.get("work") ?? "";
  const itemId = params.get("item");
  const [tab, select] = useState<Stage | null>(null);
  const [search, query] = useState("");
  const works = useSessionQuery(keys.allReviews, worksApi.allReviews);
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const detail = useSessionQuery(keys.work(id), (signal) => worksApi.detail(id, signal), !!id);
  const names = new Map(cards.data?.map((c) => [c.id, c.name]));
  const rows = queue(works.data ?? [], names);
  const loading = <StatusPanel tone="loading" title="Загружаем работы…" />;
  const problem = cards.error ?? works.error;
  const alert = problem && (
    <StatusPanel
      tone="error"
      title="Не удалось загрузить список работ"
      text={describeWorkError(problem)}
      action={
        <Button
          onClick={() => {
            void works.refetch();
            void cards.refetch();
          }}
        >
          Повторить загрузку
        </Button>
      }
    />
  );
  if (!id) {
    if (problem) return alert;
    if (works.isPending || cards.isPending) return loading;
    return (
      <ReviewQueue
        rows={rows}
        tab={
          tab ??
          (rows.some((row) => row.stage === "ready") && !rows.some((row) => row.stage === "pending")
            ? "ready"
            : "pending")
        }
        select={(next) => {
          select(next);
          query("");
        }}
        query={search}
        search={query}
      />
    );
  }
  const work = detail.data;
  const items = work?.items.filter(submitted) ?? [];
  const item = itemId ? items.find((row) => row.id === itemId) : items[0];
  const current = rows.find((row) => row.work === id && row.item?.item_id === item?.id);
  const others = rows.filter((row) => row !== current && row.item && row.stage !== "published");
  const next = others.find((r) => r.stage === "pending") ?? others[0];
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <CabinetLink
          className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-muted-foreground"
          href={teacherRoutes.review}
        >
          <ArrowLeft size={17} />К списку работ
        </CabinetLink>
        {items.length > 1 &&
          items.map((i, n) => (
            <CabinetLink
              key={i.id}
              className="rounded-xl border bg-card px-3 py-2 text-sm font-bold aria-current:bg-primary aria-current:text-primary-foreground"
              href={link(id, i.id)}
              aria-current={i === item ? "page" : undefined}
            >
              {n + 1}. {i.test.title}
            </CabinetLink>
          ))}
      </div>
      {alert}
      {detail.error && (
        <StatusPanel
          tone="error"
          title="Не удалось обновить ответы"
          text={describeWorkError(detail.error)}
          action={<Button onClick={() => void detail.refetch()}>Повторить загрузку</Button>}
        />
      )}
      {work && item ? (
        <ReviewEditor
          key={[work.id, item.id, params.get("question")].join(":")}
          work={work}
          name={names.get(work.card_id) ?? "Ученик"}
          owner={works.data?.[0]?.teacher_id}
          item={item}
          target={params.get("question")}
          next={next}
          reload={async () => {
            const result = await detail.refetch();
            if (result.isError) return;
            return result.data?.items.filter(submitted).find((i) => i.id === item.id);
          }}
        />
      ) : detail.isPending ? (
        loading
      ) : (
        !detail.error && (
          <StatusPanel title="Сданный тест не найден" text="Выберите другую работу в списке." />
        )
      )}
    </div>
  );
}
