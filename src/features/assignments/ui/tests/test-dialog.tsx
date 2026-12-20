import { lazy, Suspense, useState } from "react";
import { Dialog, DialogTitle, DialogDescription, DialogContent } from "@/shared/ui/kit/dialog";
import { Button } from "@/shared/cabinet/ui/button";
import { useSession } from "@/shared/cabinet/session/session-context";
import { useSessionCache, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { studentsApi } from "@/features/students/api/students";
import { worksApi, describeWorkError, type WorkInput } from "../../api/works";
import type { InteractiveTest } from "../../api/interactive-tests";
import { WorkForm } from "../works/work-form";
import type { TestAction } from "./test-editor";

const TestPreview = lazy(() => import("./test-preview").then((m) => ({ default: m.TestPreview })));

function AssignTest({
  cardId,
  test,
  busy,
  setBusy,
  done,
}: {
  cardId?: string | undefined;
  test: InteractiveTest;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  done: (count: number) => void;
}) {
  const { timezone } = useSession();
  const cache = useSessionCache();
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const groups = useSessionQuery(keys.workGroups, worksApi.groups);
  const [error, setError] = useState("");
  async function create(input: WorkInput) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const result = await worksApi.create(input);
      await cache.invalidate(keys.works, keys.learner);
      done(result.works.length);
      return true;
    } catch (reason) {
      setError(describeWorkError(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!cards.data || !groups.data) {
    if (cards.error || groups.error)
      return (
        <div role="alert" className="grid gap-3">
          Не удалось загрузить получателей.
          <Button
            onClick={() => {
              void cards.refetch();
              void groups.refetch();
            }}
          >
            Повторить
          </Button>
        </div>
      );
    return <p role="status">Загружаем получателей…</p>;
  }
  return (
    <>
      <WorkForm
        fixedTest
        busy={busy}
        choices={{ tests: [test], materials: [], cards: cards.data, groups: groups.data }}
        zone={timezone}
        onCreate={create}
        context={{
          ...(cards.data.some((c) => c.id === cardId && c.status === "active") && cardId
            ? { cardId }
            : {}),
          testId: test.id,
          testVersion: test.content_version,
        }}
      />
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
export function TestDialog({
  cardId,
  mode,
  test,
  onClose,
  returnFocus,
}: {
  cardId?: string | undefined;
  mode: TestAction;
  test: InteractiveTest;
  onClose: (count?: number) => void;
  returnFocus: HTMLElement | null;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!busy}
        className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto rounded-2xl bg-card p-4 [overflow-wrap:anywhere] sm:max-w-xl sm:p-6"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocus?.focus();
        }}
      >
        <DialogTitle className="pr-10">
          {mode === "assign" ? "Назначить работу" : "Просмотр ученика и PDF"}
        </DialogTitle>
        <DialogDescription>
          {test.title} · Задач: {test.items.length} · Баллов:{" "}
          {test.items.reduce((sum, q) => sum + q.points, 0)}
        </DialogDescription>
        {mode === "assign" ? (
          <AssignTest cardId={cardId} test={test} busy={busy} setBusy={setBusy} done={onClose} />
        ) : (
          <Suspense fallback={<p role="status">Готовим просмотр…</p>}>
            <TestPreview saved={test} />
          </Suspense>
        )}
      </DialogContent>
    </Dialog>
  );
}
