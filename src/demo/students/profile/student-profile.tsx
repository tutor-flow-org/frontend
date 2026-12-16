import { Ellipsis, GraduationCap, Plus, Upload, X } from "lucide-react";
import { useState } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import { getSchedule, getStudentDetails, removeStudent, setStudentStatus } from "../../data";
import type { ScheduleLesson, Student, StudentStatus } from "../../../shared/cabinet/model/types";
import { Avatar } from "../../../shared/cabinet/ui/avatar";
import { Button } from "../../../shared/cabinet/ui/button";
import { cx } from "../../../shared/cabinet/ui/cx";
import { useNotifier } from "../../../shared/cabinet/ui/notifications";
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/shared/ui/kit/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/kit/dropdown-menu";
import { Tabs, TabsContent } from "@/shared/ui/kit/tabs";
import { LessonSheet } from "../../schedule/lesson-sheet";
import { AssignWorkDialog } from "../../workshop/assign-work-dialog";
import { NewLessonSheet, type NewLessonSeed } from "../../schedule/new-lesson-sheet";
import { PaymentDialog } from "../payment-dialog";
import { RemoveStudentDialog } from "../remove-student-dialog";
import { LessonsTab } from "./lessons-tab";
import { MaterialDialog } from "./material-dialog";
import { MaterialsTab } from "./materials-tab";
import { NotesTab } from "./notes-tab";
import { OverviewTab, type ProfileTab } from "./overview-tab";
import { PaymentsTab } from "./payments-tab";
import { ProfileSummary } from "./profile-summary";
import { TasksTab } from "./tasks-tab";
import styles from "../../../features/students/ui/profile/overview.module.css";
import {
  StudentProfileContent,
  StudentProfileTabs,
} from "../../../features/students/ui/profile/student-profile-chrome";
import tabStyles from "../../../features/students/ui/profile/student-tabs.module.css";
import recordStyles from "../../../features/students/ui/profile/profile-records.module.css";

const sheet = cabinet.teacher.students.sheet;
const text = cabinet.teacher.students.profile;

type Props = {
  student: Student | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

type Actions = {
  onLesson: (seed: NewLessonSeed) => void;
  onPayment: () => void;
  onMaterial: () => void;
  onTask: () => void;
  onRemove: () => void;
  onOpenLesson: (lesson: ScheduleLesson) => void;
};

function Profile({ student, actions }: { student: Student; actions: Actions }) {
  const { notify } = useNotifier();
  const [tab, setTab] = useState<ProfileTab>("overview");
  const { today } = getSchedule();
  const details = getStudentDetails(student.id);
  const focusedTab = tab === "lessons" || tab === "tasks";
  const recordTab = tab === "materials" || tab === "payments" || tab === "notes";
  // Счётчики на вкладках: что требует внимания или сколько записей внутри.
  const counts: Record<ProfileTab, number | "dot" | null> = {
    overview: null,
    lessons: null,
    tasks: details.tasks.filter((task) => task.status !== "done").length,
    materials: details.materials.length,
    payments: student.balance < 0 ? "dot" : null,
    notes: details.notes.length,
  };

  const moveTo = (status: StudentStatus) => {
    setStudentStatus(student.id, status);
    notify(sheet.statusDone[status](student.name));
  };

  return (
    <>
      <header className="relative flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b px-5 py-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-4 max-[640px]:pr-12">
          <Avatar initials={student.initials} color={student.color} large />
          <div className="grid min-w-0 gap-1">
            <DialogTitle className="m-0 font-[family-name:var(--font-display)] text-2xl leading-tight font-black tracking-tight break-words max-[640px]:text-xl">
              {student.name}
            </DialogTitle>
            <DialogDescription className="m-0 text-base font-semibold">
              {text.goalLabel(student.goal)}
            </DialogDescription>
          </div>
        </div>
        {/* На телефоне действия — одной строкой с прокруткой, чтобы шапка не съедала экран. */}
        <div className="flex items-center gap-2 max-[640px]:-mx-5 max-[640px]:w-[calc(100%+2.5rem)] max-[640px]:overflow-x-auto max-[640px]:px-5 [&>*]:shrink-0">
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => actions.onLesson({ studentId: student.id })}
          >
            {text.actions.lesson}
          </Button>
          <Button icon={Plus} onClick={actions.onPayment}>
            {text.actions.payment}
          </Button>
          <Button icon={Plus} onClick={actions.onTask}>
            {text.actions.task}
          </Button>
          <Button icon={Upload} onClick={actions.onMaterial}>
            {text.actions.material}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button icon={Ellipsis} aria-label={text.actions.more} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {/* Пункты зависят от текущего статуса (STUDENTS-4). */}
              {student.status !== "active" && (
                <DropdownMenuItem onSelect={() => moveTo("active")}>
                  {sheet.moreItems.restore}
                </DropdownMenuItem>
              )}
              {student.status === "active" && (
                <DropdownMenuItem onSelect={() => moveTo("pause")}>
                  {sheet.moreItems.pause}
                </DropdownMenuItem>
              )}
              {student.status !== "archive" && (
                <DropdownMenuItem onSelect={() => moveTo("archive")}>
                  {sheet.moreItems.archive}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={actions.onRemove}>
                {sheet.moreItems.remove}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <DialogClose asChild>
          <Button
            icon={X}
            aria-label={text.close}
            className="max-[640px]:absolute max-[640px]:top-4 max-[640px]:right-4"
          />
        </DialogClose>
      </header>

      {/* Каждая вкладка использует свою композицию на полной ширине карточки. */}
      <div
        className={cx(
          "relative min-h-0 flex-1 overflow-y-auto",
          tab === "overview"
            ? styles.overviewBody
            : focusedTab
              ? tabStyles.body
              : recordTab
                ? recordStyles.body
                : "lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:overflow-hidden",
        )}
      >
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as ProfileTab)}
          className="relative min-w-0 gap-0 lg:overflow-y-auto"
        >
          {tab === "overview" && <GraduationCap className={styles.watermark} aria-hidden="true" />}
          <StudentProfileTabs counts={counts} />
          <div
            className={cx(
              "relative w-full shrink-0 px-5 pt-2 pb-6 sm:px-6",
              tab === "overview" && styles.content,
            )}
          >
            <TabsContent value="overview">
              <OverviewTab student={student} today={today} onOpenLesson={actions.onOpenLesson} />
            </TabsContent>
            <TabsContent value="lessons">
              <LessonsTab
                student={student}
                onOpenLesson={actions.onOpenLesson}
                onAddLesson={() => actions.onLesson({ studentId: student.id })}
              />
            </TabsContent>
            <TabsContent value="tasks">
              <TasksTab student={student} today={today} />
            </TabsContent>
            <TabsContent value="materials">
              <MaterialsTab student={student} onSend={actions.onMaterial} />
            </TabsContent>
            <TabsContent value="payments">
              <PaymentsTab student={student} onAdd={actions.onPayment} />
            </TabsContent>
            <TabsContent value="notes">
              <NotesTab student={student} />
            </TabsContent>
          </div>
        </Tabs>
        {tab !== "overview" && !focusedTab && !recordTab && (
          <aside className="hidden border-l border-border/60 p-4 lg:block lg:overflow-y-auto">
            <ProfileSummary
              student={student}
              today={today}
              onAssignSchedule={() =>
                actions.onLesson({ studentId: student.id, repeatWeekly: true })
              }
            />
          </aside>
        )}
      </div>
    </>
  );
}

/** Карточка ученика с кратким обзором и существующими разделами (STUDENT-OVERVIEW-1). */
export function StudentProfile({ student, onClose, onCloseAutoFocus }: Props) {
  const { notify } = useNotifier();
  const [newLesson, setNewLesson] = useState<NewLessonSeed | null>(null);
  const [paymentFor, setPaymentFor] = useState<Student | null>(null);
  const [materialFor, setMaterialFor] = useState<Student | null>(null);
  const [taskFor, setTaskFor] = useState<Student | null>(null);
  const [removing, setRemoving] = useState<Student | null>(null);
  const [lesson, setLesson] = useState<ScheduleLesson | null>(null);

  const confirmRemove = (target: Student) => {
    removeStudent(target.id);
    setRemoving(null);
    onClose();
    notify(sheet.remove.done(target.name));
  };

  return (
    <>
      <Dialog open={student !== null} onOpenChange={(open) => !open && onClose()}>
        <StudentProfileContent onCloseAutoFocus={onCloseAutoFocus}>
          {student && (
            <Profile
              key={student.id}
              student={student}
              actions={{
                onLesson: setNewLesson,
                onPayment: () => setPaymentFor(student),
                onMaterial: () => setMaterialFor(student),
                onTask: () => setTaskFor(student),
                onRemove: () => setRemoving(student),
                onOpenLesson: setLesson,
              }}
            />
          )}
        </StudentProfileContent>
      </Dialog>
      {/* «+ Урок» открывает ту же панель, что в расписании, с этим учеником (SCHEDULE-1). */}
      <NewLessonSheet seed={newLesson} onClose={() => setNewLesson(null)} />
      <PaymentDialog student={paymentFor} onClose={() => setPaymentFor(null)} />
      <MaterialDialog student={materialFor} onClose={() => setMaterialFor(null)} />
      {/* «+ Задание» — выбор из «Моих заданий» и выдача сразу этому ученику (TASKS-6). */}
      <AssignWorkDialog
        open={taskFor !== null}
        studentId={taskFor?.id}
        onClose={() => setTaskFor(null)}
      />
      <RemoveStudentDialog
        student={removing}
        onCancel={() => setRemoving(null)}
        onConfirm={confirmRemove}
      />
      <LessonSheet lesson={lesson} onClose={() => setLesson(null)} />
    </>
  );
}
