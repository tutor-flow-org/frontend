import { useBlocker } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/shared/ui/kit/dialog";
import { useNotifier } from "@/shared/cabinet/ui/notifications";
import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { Library, ArrowRight } from "lucide-react";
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

const MyTests = lazy(() =>
  import("@/features/assignments/ui/tests/my-tests").then((m) => ({ default: m.MyTests })),
);

const workspaceRoutes = new Set<string>([
  teacherRoutes.tasksCreate,
  teacherRoutes.tasksBank,
  teacherRoutes.tasksMine,
  teacherRoutes.tests,
]);

export function TestsPage({ tab }: { tab: TasksTab }) {
  const source = new URLSearchParams(useSearch()).get("source");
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
      navigate(teacherRoutes.tasksCreate, { scroll: false });
    }
  }
  function edit(test: InteractiveTest | null) {
    if (!test || test.id !== editor.saved?.id) {
      setDelivery(null);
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
    <TasksFrame tab={tab}>
      {tab !== "create" && (count > 0 || editor.dirty) && (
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
        <section className="grid justify-items-center gap-3 rounded-3xl border bg-card px-4 py-12 text-center">
          <Library className="text-primary" size={32} aria-hidden="true" />
          <h2 className="m-0 text-xl font-extrabold">Общий банк пока пуст</h2>
          <p className="m-0 max-w-md text-sm text-muted-foreground">
            Загрузите файл или выберите свои материалы, чтобы собрать работу.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setPicker(true);
              navigate(teacherRoutes.tasksCreate);
            }}
          >
            К моим материалам
          </Button>
        </section>
      )}
      {tab === "mine" && (
        <Suspense fallback={<p role="status">Загружаем задания…</p>}>
          <MyTests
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
              navigate(teacherRoutes.tasksCreate);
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
