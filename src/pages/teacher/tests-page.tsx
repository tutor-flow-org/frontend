import { useBlocker } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/shared/ui/kit/dialog";
import { useNotifier } from "@/shared/cabinet/ui/notifications";
import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { navigate, useSearch } from "@/app/router";
import { teacherRoutes } from "@/config/routes";
import { Button } from "@/shared/cabinet/ui/button";

import { TasksFrame, type TasksTab } from "@/features/assignments/ui/tasks-frame";
import { MAX_MATERIALS, Preparation } from "@/features/assignments/ui/tests/preparation";
import { TestEditor, type TestAction } from "@/features/assignments/ui/tests/test-editor";
import { TestDialog } from "@/features/assignments/ui/tests/test-dialog";
import { useTestDraft } from "@/features/assignments/ui/tests/use-test-draft";
import type { InteractiveTest } from "@/features/assignments/api/interactive-tests";
import styles from "@/features/assignments/ui/tasks.module.css";

import { initialSelection } from "@/features/assignments/ui/tests/exam-selection";
const ExamBank = lazy(() =>
  import("@/features/assignments/ui/tests/exam-bank").then((m) => ({ default: m.ExamBank })),
);
const IssuedWorks = lazy(() =>
  import("@/features/assignments/ui/tests/my-tests").then((m) => ({ default: m.IssuedWorks })),
);
const MyTests = lazy(() =>
  import("@/features/assignments/ui/tests/my-tests").then((m) => ({ default: m.MyTests })),
);

const workspaceRoutes = new Set<string>([
  teacherRoutes.tasksCreate,
  teacherRoutes.tasksBank,
  teacherRoutes.tasksMine,
  teacherRoutes.tests,
]);

export function TestsPage({ tab: requested }: { tab: TasksTab }) {
  const search = new URLSearchParams(useSearch());
  const source = search.get("source");
  const tab = source && requested === "issued" ? "create" : requested;
  const [selection, setSelection] = useState(initialSelection);
  const [confirmNew, setConfirmNew] = useState(false);
  const begin = () => {
    edit(null);
    setSelection(initialSelection);
    setConfirmNew(false);
    navigate(teacherRoutes.tests);
  };
  const [picker, setPicker] = useState(false);
  const [selected, setSelected] = useState<string[]>(() => (source ? [source] : []));
  const [dialog, setDialog] = useState<{
    mode: TestAction;
    test: InteractiveTest;
    returnFocus: HTMLElement | null;
  } | null>(null);
  const { notify } = useNotifier();
  const [delivery, setDelivery] = useState<{ id: string; version: string; count: number } | null>(
    null,
  );
  const jump = useRef(false);
  const draftRef = useRef<HTMLDivElement>(null);
  const editor = useTestDraft();
  const count = editor.draft.items.length;
  const blocker = useBlocker(
    ({ nextLocation }) =>
      (editor.dirty || editor.processing) && !workspaceRoutes.has(nextLocation.pathname),
  );
  function focusDraft() {
    draftRef.current?.focus({ preventScroll: true });
    draftRef.current?.scrollIntoView({ block: "start" });
  }
  useLayoutEffect(() => {
    if (tab === "create" && jump.current) {
      jump.current = false;
      focusDraft();
    }
  }, [tab]);
  function showDraft() {
    if (tab === "create") focusDraft();
    else {
      jump.current = true;
      navigate(teacherRoutes.tests, { scroll: false });
    }
  }
  function edit(test: InteractiveTest | null) {
    if (!test || test.id !== editor.saved?.id) {
      setDelivery(null);
      setSelection(initialSelection);
      editor.open(test);
      setSelected([]);
      setPicker(false);
    }
    if (test) showDraft();
    else window.scrollTo(0, 0);
  }
  function act(mode: TestAction, test: InteractiveTest) {
    setDelivery(null);
    setDialog({
      mode,
      test,
      returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    });
  }
  return (
    <TasksFrame
      tab={tab}
      activeDraft={!!count || editor.dirty || !!editor.saved}
      onCreate={() => {
        if (editor.busy || editor.dirty) {
          setConfirmNew(true);
          return;
        }
        begin();
      }}
    >
      {confirmNew && (
        <Dialog open onOpenChange={setConfirmNew}>
          <DialogContent>
            <DialogTitle>Начать новую работу?</DialogTitle>
            <DialogDescription>
              {editor.busy
                ? "Дождитесь сохранения черновика."
                : "Несохранённые изменения текущей работы будут потеряны."}
            </DialogDescription>
            <Button onClick={() => setConfirmNew(false)}>Остаться</Button>
            <Button disabled={editor.busy} onClick={begin}>
              Создать новую работу
            </Button>
          </DialogContent>
        </Dialog>
      )}
      {tab === "issued" && (
        <Suspense fallback={<p role="status">Загружаем выдачи…</p>}>
          <IssuedWorks />
        </Suspense>
      )}
      {tab !== "create" && tab !== "bank" && (count > 0 || editor.dirty) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-3">
          <strong className="text-sm">
            {editor.draft.title || "Черновик"} ·{" "}
            {editor.error ? "Не сохранено" : editor.dirty ? "Есть изменения" : "Сохранено"}
          </strong>
          <Button icon={ArrowRight} variant="lime" onClick={showDraft}>
            Открыть черновик · {count}
          </Button>
        </div>
      )}
      <div hidden={tab !== "create"}>
        <div className={styles.create + " " + styles.compose}>
          <Preparation
            key={editor.revision}
            picker={picker}
            setPicker={setPicker}
            editor={editor}
            selected={selected}
            onSelect={setSelected}
            onShowDraft={showDraft}
          />
          <div className={styles.draftWrap + " " + styles.editorWrap} ref={draftRef} tabIndex={-1}>
            <TestEditor
              key={editor.revision}
              assigned={
                delivery &&
                delivery.id === editor.saved?.id &&
                delivery.version === editor.saved.content_version
                  ? delivery.count
                  : undefined
              }
              editor={editor}
              onNew={() => edit(null)}
              onAction={act}
            />
          </div>
        </div>
      </div>
      {tab === "bank" && (
        <Suspense fallback={<p role="status">Открываем банк…</p>}>
          <ExamBank
            editor={editor}
            selection={selection}
            update={setSelection}
            onBuild={showDraft}
          />
        </Suspense>
      )}
      {tab === "mine" && (
        <Suspense fallback={<p role="status">Загружаем задания…</p>}>
          <MyTests
            materials={search.has("materials")}
            delivery={delivery}
            editor={editor}
            onEdit={edit}
            onAction={act}
            onMaterial={(id) => {
              if (!selected.includes(id) && selected.length >= MAX_MATERIALS) {
                notify("Уже выбрано восемь материалов. Уберите один в разделе «Собрать».");
                return;
              }
              setSelected([...new Set([...selected, id])]);
              navigate(teacherRoutes.tests);
            }}
          />
        </Suspense>
      )}
      {blocker.state === "blocked" && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) blocker.reset();
          }}
        >
          <DialogContent className="rounded-2xl bg-card">
            <DialogTitle className="pr-8">Выйти из конструктора?</DialogTitle>
            <DialogDescription>
              {editor.busy
                ? "Дождитесь окончания операции."
                : editor.dirty
                  ? "Изменения ещё не сохранены. При выходе они потеряются."
                  : "Работа сохранена. Можно перейти в другой раздел."}
            </DialogDescription>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => blocker.reset()}>
                Остаться
              </Button>
              <Button disabled={editor.busy} onClick={() => blocker.proceed()}>
                {editor.dirty ? "Выйти без сохранения" : "Продолжить"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {dialog && (
        <TestDialog
          {...dialog}
          cardId={
            selection.cardId && dialog.test.id === editor.saved?.id ? selection.cardId : undefined
          }
          onClose={(assigned) => {
            if (assigned !== undefined)
              setDelivery({
                id: dialog.test.id,
                version: dialog.test.content_version,
                count: assigned,
              });
            setDialog(null);
          }}
        />
      )}
    </TasksFrame>
  );
}
