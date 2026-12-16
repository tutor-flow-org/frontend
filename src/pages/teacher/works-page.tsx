import { teacherRoutes } from "../../config/routes";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { useState } from "react";
import { describeWorkError, worksApi, type WorkInput } from "../../features/assignments/api/works";
import { interactiveTestsApi } from "../../features/assignments/api/interactive-tests";
import { assignmentsApi } from "../../features/assignments/api/assignments";
import { studentsApi } from "../../features/students/api/students";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { describeError } from "../../shared/api/client";
import { useSession } from "../../shared/cabinet/session/session-context";
import { Button } from "../../shared/cabinet/ui/button";
import {
  WorkForm,
  section,
  field,
  type WorkChoices,
} from "../../features/assignments/ui/works/work-form";
import { WorkDetailPanel } from "../../features/assignments/ui/works/work-detail-panel";
import { localTime, workStatus } from "../../features/assignments/ui/works/model";
import { useSearch } from "../../app/router";
import type { WorkContext } from "../../features/assignments/ui/works/work-context";
import { useZonedNow } from "../../shared/dates/use-zoned-now";

export function WorksPage() {
  const search = new URLSearchParams(useSearch());
  const context = {
    lessonId: search.get("lesson") || undefined,
    cardId: search.get("card") || undefined,
    groupId: search.get("group") || undefined,
    testId: search.get("test") || undefined,
    testVersion: search.get("version") || undefined,
  };
  return (
    <ContextWorksPage
      key={`${context.lessonId}:${context.cardId}:${context.groupId}:${context.testId}:${context.testVersion}`}
      context={context}
    />
  );
}

function ContextWorksPage({ context }: { context: WorkContext }) {
  const { timezone: zone } = useSession();
  const { instant: now } = useZonedNow(zone);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [commandError, setError] = useState("");
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);

  const cache = useSessionCache();
  const materials = useSessionQuery(keys.materialList(), (signal) =>
    assignmentsApi.list("", "", signal),
  );
  const tests = useSessionQuery(keys.testList(), (signal) => interactiveTestsApi.list("", signal));
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const groups = useSessionQuery(keys.workGroups, worksApi.groups);
  const recipients = useSessionQuery(
    keys.lessonRecipients(context.lessonId ?? ""),
    (signal) => worksApi.lessonRecipients(context.lessonId ?? "", signal),
    Boolean(context.lessonId),
  );
  const works = useSessionQuery(keys.workList(), (signal) => worksApi.list({}, signal));
  const rows = works.data;
  const choices: WorkChoices | null =
    materials.data && tests.data && cards.data && groups.data
      ? { materials: materials.data, tests: tests.data, cards: cards.data, groups: groups.data }
      : null;
  const detailQuery = useSessionQuery(
    keys.work(selectedId ?? ""),
    (signal) => worksApi.detail(selectedId ?? "", signal),
    selectedId !== null,
  );
  const detail = selectedId ? detailQuery.data : undefined;
  const batchId = detail?.batch_id;
  const batchQuery = useSessionQuery(
    keys.workBatch(batchId ?? ""),
    (signal) => worksApi.list({ batch_id: batchId }, signal),
    !!batchId,
  );
  const batch = batchId ? batchQuery.data : undefined;
  const detailsPending =
    selectedId !== null && (detailQuery.isPending || (!!batchId && batchQuery.isPending));
  const queryError =
    materials.error ??
    tests.error ??
    cards.error ??
    groups.error ??
    (context.lessonId ? recipients.error : null) ??
    works.error ??
    (selectedId ? detailQuery.error : null) ??
    (batchId ? batchQuery.error : null);
  const error = commandError || (queryError ? describeError(queryError) : "");
  const retry = () =>
    cache.invalidate(
      keys.materials,
      keys.tests,
      keys.teacherCards,
      keys.groups,
      keys.works,
      ...(context.lessonId ? [keys.lessonRecipients(context.lessonId)] : []),
    );

  const run = async (operation: () => Promise<void>) => {
    if (busy) return false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
      return true;
    } catch (caught) {
      setError(describeWorkError(caught));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const create = (input: WorkInput) =>
    run(async () => {
      const result = await worksApi.create(input);
      setMessage(`Назначено: ${result.works.length}`);
      await cache.invalidate(keys.works, keys.learner);
    });
  const change = async (
    operation: () => Promise<{
      changed?: string[];
      deleted?: string[];
      cancelled?: string[];
      unchanged: string[];
    }>,
  ) => {
    await run(async () => {
      const result = await operation();
      setMessage(
        `Изменено: ${result.changed?.length ?? 0}; удалено: ${result.deleted?.length ?? 0}; отменено: ${result.cancelled?.length ?? 0}; без изменений: ${result.unchanged.length}.`,
      );
      if (selectedId && result.deleted?.includes(selectedId)) setSelectedId(null);
      await cache.invalidate(keys.works, keys.learner);
      setRevision((n) => n + 1);
    });
  };
  return (
    <section className="mx-auto grid w-full max-w-5xl gap-5 p-4 pb-24">
      <h1 className="text-3xl font-black">Назначенные работы</h1>
      <nav aria-label="Учебная мастерская" className="flex flex-wrap gap-3 text-sm font-bold">
        <CabinetLink href={teacherRoutes.tasksBank}>Материалы</CabinetLink>
        <CabinetLink href={teacherRoutes.tests}>Интерактивные тесты</CabinetLink>
        <CabinetLink href={teacherRoutes.works}>Назначенные работы</CabinetLink>
      </nav>
      {error && (
        <div role="alert" className={section}>
          <p>{error}</p>
          <div>
            <Button
              disabled={busy}
              onClick={() => {
                setError("");
                void retry();
              }}
            >
              Повторить загрузку
            </Button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {(!rows || !choices) && !error && <p role="status">Загружаем работы…</p>}
      {choices && rows && (
        <>
          {!context.lessonId || recipients.data ? (
            <WorkForm
              choices={choices}
              zone={zone}
              busy={busy}
              onCreate={create}
              context={{ ...context, recipients: recipients.data }}
            />
          ) : (
            !recipients.error && <p role="status">Загружаем участников занятия…</p>
          )}
          <section className={section}>
            <h2 className="text-xl font-bold">История назначений</h2>
            <label className="grid gap-1">
              Ученик
              <select
                className={field}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="">Все ученики</option>
                {choices.cards.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.name}
                  </option>
                ))}
              </select>
            </label>
            {rows.filter((item) => !filter || item.card_id === filter).length === 0 && (
              <p>Назначений пока нет.</p>
            )}
            <ul className="grid gap-2">
              {rows
                .filter((item) => !filter || item.card_id === filter)
                .map((item) => (
                  <li key={item.id} className="grid gap-1 rounded-xl border p-3">
                    <b>{item.title}</b>
                    <span>
                      {choices.cards.find((card) => card.id === item.card_id)?.name ?? "Ученик"} ·{" "}
                      {workStatus(item, now)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Срок: {localTime(item.due_at, zone) || "без срока"}
                    </span>
                    <div>
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setError("");
                          setSelectedId(item.id);
                        }}
                      >
                        Открыть работу
                      </Button>
                    </div>
                  </li>
                ))}
            </ul>
          </section>
          {detailsPending && <p role="status">Загружаем работу…</p>}
          {detail && batch && (
            <WorkDetailPanel
              key={`${detail.id}:${revision}`}
              detail={detail}
              batch={batch}
              choices={choices}
              zone={zone}
              busy={busy}
              onClose={() => setSelectedId(null)}
              onChange={change}
            />
          )}
        </>
      )}
    </section>
  );
}
