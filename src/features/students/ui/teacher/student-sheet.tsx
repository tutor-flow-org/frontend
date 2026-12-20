import { formatRubles } from "@/shared/cabinet/model/format";
import { selfBookingEnabled } from "@/config/env";
import { CabinetLink } from "../../../../shared/cabinet/ui/cabinet-link";
import { teacherRoutes } from "../../../../config/routes";
import { StudentAvailability } from "./student-availability";
import { Archive, ArchiveRestore, Expand, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { studentsApi, studentsErrorCode, type TeacherCard } from "../../api/students";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { Button } from "../../../../shared/cabinet/ui/button";
import { useNotifier } from "../../../../shared/cabinet/ui/notifications";
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "@/shared/ui/kit/dialog";
import { Tabs, TabsContent } from "@/shared/ui/kit/tabs";
import {
  StudentProfileContent,
  StudentProfileTabs,
  type ProfileTab,
} from "../profile/student-profile-chrome";
import { StudentActivity } from "./student-activity";
import { CabinetDetails } from "../../../../shared/cabinet/cabinet-details";
import { useSession } from "../../../../shared/cabinet/session/session-context";
import { nowIn } from "../../../../shared/dates/zoned";
import { cx } from "../../../../shared/cabinet/ui/cx";
import {
  NewLessonSheet,
  type LiveLessonSeed,
} from "../../../scheduling/ui/teacher/new-lesson-sheet";
import { LessonSheet } from "../../../scheduling/ui/teacher/lesson-sheet";
import { lessonsApi, type LiveLesson } from "../../../scheduling/api/lessons";
import styles from "../profile/overview.module.css";
import tabStyles from "../profile/student-tabs.module.css";
import recordStyles from "../profile/profile-records.module.css";
import { CardForm } from "./card-form";
import layout from "./directory.module.css";
import { CardAvatar, StudentSummary, type Summary } from "./students-table";
import { describeError } from "../../../../shared/api/client";
import { useSessionCache } from "../../../../shared/api/query";
import { keys } from "../../../../shared/api/query-keys";
import { ProfilesSection } from "./profiles-section";
import { profilesApi } from "../../api/profiles-api";
import { ParentsSection } from "./parents-section";

const text = cabinet.teacher.live;

type Props = {
  card: TeacherCard | null;
  summary?: Summary;
  expand?: () => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  onChanged: (card: TeacherCard) => void;
  onDeleted: (id: string) => void;
};

export function StudentSheet({
  card,
  summary,
  expand,
  onClose,
  onCloseAutoFocus,
  onChanged,
  onDeleted,
}: Props) {
  const { notify } = useNotifier();
  const [busy, setBusy] = useState(false);
  const remove = async (target: TeacherCard) => {
    if (
      busy ||
      !window.confirm(
        "Удалить карточку окончательно? Учебные профили, приглашения, связи и членство в группах будут удалены. Аккаунт ученика останется.",
      )
    )
      return;
    setBusy(true);
    try {
      await profilesApi.removeCard(target.id);
      onDeleted(target.id);
      notify("Карточка удалена");
    } catch (error) {
      notify(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  const toggleArchive = async (target: TeacherCard) => {
    if (busy) return;
    setBusy(true);
    try {
      const archive = target.status === "active";
      const next = archive ? await studentsApi.archive(target) : await studentsApi.restore(target);
      onChanged(next);
      notify(archive ? text.sheet.archived(target.name) : text.sheet.restored(target.name));
    } catch (error) {
      const code = studentsErrorCode(error);
      notify(text.errors[code]);
    } finally {
      setBusy(false);
    }
  };

  const profile = card && (
    <LiveProfile
      key={card.id}
      card={card}
      summary={summary}
      expand={expand}
      busy={busy}
      onChanged={onChanged}
      onArchive={() => void toggleArchive(card)}
      onRemove={() => void remove(card)}
    />
  );
  if (expand)
    return (
      <section aria-label="Карточка ученика" className={layout.detail}>
        {profile}
      </section>
    );
  return (
    <Dialog open={card !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <StudentProfileContent onCloseAutoFocus={onCloseAutoFocus} className={layout.dialog}>
        {profile}
      </StudentProfileContent>
    </Dialog>
  );
}

function LiveProfile({
  card,
  summary,
  expand,
  busy,
  onChanged,
  onArchive,
  onRemove,
}: {
  card: TeacherCard;
  summary?: Summary;
  expand?: () => void;
  busy: boolean;
  onChanged: (card: TeacherCard) => void;
  onArchive: () => void;
  onRemove: () => void;
}) {
  const { timezone } = useSession();
  const { notify } = useNotifier();
  const cache = useSessionCache();
  const [tab, setTab] = useState<ProfileTab>("overview");
  const [newLesson, setNewLesson] = useState<LiveLessonSeed | null>(null);
  const [lesson, setLesson] = useState<LiveLesson | null>(null);
  const refresh = () => cache.invalidate(keys.schedule, keys.works, keys.payments);
  const reloadLesson = () => {
    void refresh()
      .then(async () => {
        if (!lesson) return;
        const next = await cache.fetch(keys.lesson(lesson.id), (signal) =>
          lessonsApi.get(lesson.id, signal),
        );
        setLesson((current) => (current?.id === next.id ? next : current));
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError"))
          notify(describeError(error));
      });
  };
  return (
    <>
      {expand ? (
        <header className={layout.identity}>
          <CardAvatar card={card} large />
          <div>
            <h2>{card.name}</h2>
            <small>
              {card.status === "archived"
                ? "В архиве"
                : card.hasStudentAccount
                  ? "Аккаунт подключён"
                  : "Без подключения"}
            </small>
          </div>
          <Button icon={Expand} size="sm" onClick={expand}>
            Вся карточка
          </Button>
        </header>
      ) : (
        <header className="relative flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-4 max-[640px]:pr-12">
            <CardAvatar card={card} large />
            <div className="grid min-w-0 gap-1">
              <DialogTitle className="m-0 font-[family-name:var(--font-display)] text-2xl leading-tight font-black tracking-tight break-words max-[640px]:text-xl">
                {card.name}
              </DialogTitle>
              <DialogDescription className="m-0 flex flex-wrap items-center gap-2 text-base font-semibold">
                {card.hasStudentAccount ? text.linked.student : text.linked.unlinked}
                {card.status === "archived" && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">
                    {text.sheet.archivedBadge}
                  </span>
                )}
              </DialogDescription>
            </div>
          </div>
          <div className="flex items-center gap-2 max-[640px]:w-full max-[640px]:overflow-x-auto [&>*]:shrink-0">
            <Button
              variant="primary"
              icon={Plus}
              disabled={busy || card.status === "archived"}
              onClick={() => setNewLesson({ date: nowIn(timezone).today, cardId: card.id })}
            >
              Урок
            </Button>
            <Button onClick={() => setTab("tasks")}>Задания</Button>
            <Button
              icon={card.status === "active" ? Archive : ArchiveRestore}
              disabled={busy}
              onClick={onArchive}
            >
              {card.status === "active" ? text.sheet.archive : text.sheet.restore}
            </Button>
          </div>
          <DialogClose asChild>
            <Button
              icon={X}
              aria-label={cabinet.teacher.students.profile.close}
              disabled={busy}
              className="max-[640px]:absolute max-[640px]:top-4 max-[640px]:right-4"
            />
          </DialogClose>
        </header>
      )}
      <div
        className={
          expand
            ? layout.inner
            : cx(
                "relative min-h-0 flex-1 overflow-y-auto",
                tab === "overview"
                  ? styles.overviewBody
                  : tab === "lessons" || tab === "tasks"
                    ? tabStyles.body
                    : recordStyles.body,
              )
        }
      >
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as ProfileTab)}
          className="relative min-w-0 gap-0"
        >
          <StudentProfileTabs />
          <div
            className={
              expand
                ? layout.body
                : cx(
                    "relative w-full shrink-0 px-5 pt-2 pb-6 sm:px-6",
                    tab === "overview" && styles.content,
                  )
            }
          >
            <TabsContent value="overview">
              <div
                className={
                  expand
                    ? undefined
                    : "grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
                }
              >
                <div className="grid min-w-0 gap-5">
                  {summary && (
                    <StudentSummary
                      summary={summary}
                      card={card}
                      onEdit={() => setTab("notes")}
                      onLesson={setLesson}
                      onTasks={() => setTab("tasks")}
                      onConnect={expand}
                    />
                  )}
                  {!expand && (
                    <StudentActivity
                      cardId={card.id}
                      kind="lessons"
                      timeZone={timezone}
                      onOpenLesson={setLesson}
                    />
                  )}
                </div>
                {!expand && (
                  <div className="grid min-w-0 gap-5">
                    <ParentsSection key={`${card.id}:${card.status}`} card={card} />
                    <CabinetDetails title="Подробнее: учебные профили и управление карточкой">
                      <ProfilesSection
                        key={`${card.id}:${card.status}`}
                        cardId={card.id}
                        archived={card.status === "archived"}
                      />
                      <Button icon={Trash2} disabled={busy} onClick={onRemove}>
                        Удалить карточку
                      </Button>
                    </CabinetDetails>
                  </div>
                )}
              </div>
            </TabsContent>
            <TabsContent value="lessons">
              {selfBookingEnabled && (
                <CabinetDetails title="Подробнее: удобное время ученика">
                  <StudentAvailability
                    cardId={card.id}
                    timezone={timezone}
                    onCreate={(date, start) => setNewLesson({ date, start, cardId: card.id })}
                  />
                </CabinetDetails>
              )}
              <StudentActivity
                cardId={card.id}
                kind="lessons"
                timeZone={timezone}
                onOpenLesson={setLesson}
              />
            </TabsContent>
            <TabsContent value="tasks">
              <StudentActivity
                cardId={card.id}
                kind="tasks"
                timeZone={timezone}
                onOpenLesson={setLesson}
              />
            </TabsContent>
            <TabsContent value="materials">
              <section className={styles.card}>
                <header className={styles.cardHeader}>
                  <h3>Материалы ученика</h3>
                </header>
                <p>
                  Отдельная библиотека материалов ученика пока не подключена. Материалы выданных
                  работ доступны в разделе «Задания».
                </p>
                <Button onClick={() => setTab("tasks")}>Открыть задания</Button>
              </section>
            </TabsContent>
            <TabsContent value="payments">
              <section className={styles.card}>
                <header className={styles.cardHeader}>
                  <h3>Оплаты ученика</h3>
                </header>
                {summary && summary.row.balance !== null && (
                  <p>
                    К оплате · <b>{formatRubles(summary.row.balance)}</b>
                  </p>
                )}
                <p>Откройте занятие ученика, чтобы записать полученную оплату.</p>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={() => setTab("lessons")}>К занятиям ученика</Button>
                  <CabinetLink href={teacherRoutes.finance}>Журнал оплат</CabinetLink>
                </div>
              </section>
            </TabsContent>
            <TabsContent value="notes">
              <div className="mx-auto w-full max-w-3xl">
                <CardForm
                  key={`${card.id}:${card.name}:${card.note}`}
                  card={card}
                  onSaved={onChanged}
                />
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>
      <NewLessonSheet
        seed={newLesson}
        cards={[card]}
        timeZone={timezone}
        onClose={() => setNewLesson(null)}
        onCreated={() => {
          setNewLesson(null);
          refresh();
          notify("Занятие сохранено");
        }}
      />
      <LessonSheet
        lesson={lesson}
        card={card}
        timeZone={timezone}
        onClose={() => setLesson(null)}
        onChanged={(next) => {
          setLesson(next);
          refresh();
        }}
        onConflict={reloadLesson}
      />
    </>
  );
}
