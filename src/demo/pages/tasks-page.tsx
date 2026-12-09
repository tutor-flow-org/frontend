import { useState } from "react";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import type { Work, WorkKind } from "../tasks/library";
import { getDraft } from "../tasks/draft";
import { StudyHeading } from "../../features/assignments/ui/study-heading";
import styles from "../../features/assignments/ui/tasks.module.css";
import { Tabs } from "../../shared/cabinet/ui/tabs";
import { AssignWorkDialog } from "../workshop/assign-work-dialog";
import { PrintDialog, type PrintSource } from "../workshop/print-dialog";
import { SaveWorkDialog } from "../workshop/save-work-dialog";
import { TasksBank } from "./tasks-bank";
import { TasksCreate } from "./tasks-create";
import { TasksMine } from "./tasks-mine";

const text = cabinet.teacher.tasks;

import type { TasksTab } from "../../features/assignments/ui/tasks-frame";

const tabIds: TasksTab[] = ["create", "bank", "mine"];
const tabItems = text.tabs.map((tab, index) => ({
  id: tabIds[index] ?? "create",
  label: tab.label,
  href: tab.path,
}));

export function TasksPage({ tab }: { tab: TasksTab }) {
  const [saving, setSaving] = useState<WorkKind | null>(null);
  const [assigning, setAssigning] = useState<Work | null>(null);
  const [printing, setPrinting] = useState<PrintSource | null>(null);
  const printDraft = () => {
    const draft = getDraft();
    setPrinting({ title: draft.title || cabinet.teacher.tasks.title, items: draft.items });
  };

  return (
    <div className={styles.page}>
      <StudyHeading title={text.title} />
      <div className={styles.tabs}>
        <Tabs label={text.tabsLabel} items={tabItems} selectedId={tab} />
      </div>
      {tab === "create" && <TasksCreate onSave={setSaving} onPdf={printDraft} />}
      {tab === "bank" && <TasksBank />}
      {tab === "mine" && (
        <TasksMine
          onAssign={setAssigning}
          onPdf={(work) => setPrinting({ title: work.title, items: work.items })}
        />
      )}
      <SaveWorkDialog
        kind={saving}
        onClose={() => setSaving(null)}
        onSaved={(work, assign) => {
          setSaving(null);
          if (assign) setAssigning(work);
        }}
      />
      <AssignWorkDialog
        open={assigning !== null}
        work={assigning}
        onClose={() => setAssigning(null)}
      />
      <PrintDialog source={printing} onClose={() => setPrinting(null)} />
    </div>
  );
}
