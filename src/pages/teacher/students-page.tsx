import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { navigate } from "../../app/router";
import { teacherRoutes } from "../../config/routes";
import { List, Table2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/kit/toggle-group";
import { StudentsJournal } from "../../features/students/ui/students-journal";
import { cardColor } from "../../shared/cabinet/model/card-color";
import { initialsOf } from "../../features/students/model/new-student";
import { nowIn } from "../../shared/dates/zoned";
import { useSession } from "../../shared/cabinet/session/session-context";
import {
  Archive as PhArchive,
  CloudSlash as PhCloudSlash,
  MagnifyingGlass as PhMagnifyingGlass,
  UserPlus as PhUserPlus,
} from "@phosphor-icons/react";
import { Search, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  studentsApi,
  studentsErrorCode,
  type TeacherCard,
} from "../../features/students/api/students";
import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { Button } from "../../shared/cabinet/ui/button";
import { EmptyState } from "../../shared/cabinet/ui/empty-state";
import { useNotifier } from "../../shared/cabinet/ui/notifications";
import { StudentsHeading } from "../../features/students/ui/students-heading";
import styles from "../../features/students/ui/students.module.css";
import { Tabs } from "../../shared/cabinet/ui/tabs";
import { Input } from "@/shared/ui/kit/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/shared/ui/kit/dialog";
import { StudentSheet } from "../../features/students/ui/teacher/student-sheet";
import {
  LiveStudentCards,
  TeacherStudentsTable,
} from "../../features/students/ui/teacher/students-table";
import {
  createStudentHref,
  liveStudentsHref,
  useLiveStudentsUrl,
  type LiveTab,
} from "../../features/students/ui/teacher/use-live-students-url";
import {
  placeCard,
  useTeacherStudents,
} from "../../features/students/ui/teacher/use-teacher-students";

const text = cabinet.teacher.live;

export function matchesQuery(card: TeacherCard, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase("ru");
  return needle === "" || card.name.toLocaleLowerCase("ru").includes(needle);
}

export function StudentsPage() {
  const { notify } = useNotifier();
  const { timezone } = useSession();
  const [view, setView] = useState<"journal" | "list">("journal");
  const { state, retry, update } = useTeacherStudents();
  const { tab, studentId, creating, go } = useLiveStudentsUrl();
  const lastStudentId = useRef(studentId);
  useEffect(() => {
    if (studentId) lastStudentId.current = studentId;
  }, [studentId]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const create = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const card = await studentsApi.create(name);
      await update((data) => placeCard(data, card));
      setName("");
      navigate(liveStudentsHref("active", card.id), { replace: true, scroll: false });
      notify(text.sheet.saved);
    } catch (caught) {
      setError(text.errors[studentsErrorCode(caught)]);
    } finally {
      setBusy(false);
    }
  };

  const invite = (
    <Button
      variant="primary"
      icon={UserPlus}
      onClick={() => {
        setError("");
        navigate(createStudentHref, { scroll: false });
      }}
      disabled={state.kind !== "ready"}
    >
      {text.createCard}
    </Button>
  );

  const restoreFocus = (event: Event) => {
    event.preventDefault();
    for (const button of document.querySelectorAll<HTMLElement>("[data-student-button]")) {
      if (button.dataset.studentButton === lastStudentId.current && button.offsetParent !== null) {
        button.focus();
        return;
      }
    }
  };

  const body = () => {
    if (state.kind === "loading") {
      return (
        <p className="m-0 py-10 text-center text-sm font-bold text-muted-foreground" role="status">
          {text.loading}
        </p>
      );
    }
    if (state.kind === "failed")
      return (
        <EmptyState
          icon={PhCloudSlash}
          title={text.failed}
          action={<Button onClick={retry}>{text.retry}</Button>}
        />
      );

    const { data } = state;
    const cards = data[tab].filter((card) => matchesQuery(card, query));
    if (cards.length === 0) {
      if (query.trim() !== "")
        return <EmptyState icon={PhMagnifyingGlass} title={text.empty.search} />;
      if (tab === "archived") return <EmptyState icon={PhArchive} title={text.empty.archived} />;
      return (
        <EmptyState
          icon={PhUserPlus}
          title={text.empty.first.title}
          text={text.empty.first.text}
          action={<div className="flex flex-wrap justify-center gap-2">{invite}</div>}
        />
      );
    }
    return (
      <>
        {view === "journal" ? (
          <StudentsJournal
            today={nowIn(timezone).today}
            selectedId={studentId}
            onOpen={(id) => go({ studentId: id })}
            students={cards.map((card) => ({
              id: card.id,
              name: card.name,
              initials: initialsOf(card.name),
              color: cardColor(card.id),
              goal: card.note ?? "",
              balance: null,
              recentLessons: [],
              homeworkKnown: false,
              attendanceKnown: false,
            }))}
          />
        ) : (
          <TeacherStudentsTable
            cards={cards}
            selectedId={studentId}
            onOpen={(id) => go({ studentId: id })}
          />
        )}
        <LiveStudentCards
          cards={cards}
          selectedId={studentId}
          onOpen={(id) => go({ studentId: id })}
        />
      </>
    );
  };

  const data = state.kind === "ready" ? state.data : null;
  const selected = data
    ? (data.active.find((card) => card.id === studentId) ??
      data.archived.find((card) => card.id === studentId) ??
      null)
    : null;
  const counts: Record<LiveTab, number> = {
    active: data?.active.length ?? 0,
    archived: data?.archived.length ?? 0,
  };

  return (
    <div className={styles.page}>
      <StudentsHeading title={text.title} actions={invite} />
      <div className={styles.toolbar}>
        <Tabs
          label={text.tabsLabel}
          selectedId={tab}
          items={(["active", "archived"] as LiveTab[]).map((id) => ({
            id,
            label: text.tabs[id],
            count: counts[id],
            href: liveStudentsHref(id),
          }))}
        />
        <div className={styles.actions}>
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => {
              if (value === "journal" || value === "list") setView(value);
            }}
            aria-label="Вид списка учеников"
            className={styles.viewSwitch}
          >
            <ToggleGroupItem value="journal">
              <Table2 size={15} aria-hidden="true" />
              Журнал
            </ToggleGroupItem>
            <ToggleGroupItem value="list">
              <List size={15} aria-hidden="true" />
              Список
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="relative min-w-0 max-[520px]:w-full">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={text.searchPlaceholder}
              aria-label={text.searchLabel}
              className="h-9 w-60 bg-card pl-9 max-[520px]:w-full"
            />
          </div>
        </div>
      </div>

      {body()}
      <CabinetDetails title="Подробнее: группы и подключения">
        <CabinetLink href={teacherRoutes.groups}>Группы учеников</CabinetLink>
        <p>
          Учебные профили и доступ родителей открываются из карточки ученика. Показатели
          посещаемости, проверки и финансов подключаются отдельно.
        </p>
      </CabinetDetails>

      <StudentSheet
        card={selected}
        onClose={() => go({ studentId: null })}
        onCloseAutoFocus={restoreFocus}
        onChanged={(card) => void update((current) => placeCard(current, card))}
        onDeleted={(id) => {
          void update((current) => ({
            active: current.active.filter((card) => card.id !== id),
            archived: current.archived.filter((card) => card.id !== id),
          }));
          go({ studentId: null });
        }}
      />
      <Dialog
        open={creating && state.kind === "ready"}
        onOpenChange={(open) => {
          if (!busy && !open) {
            navigate(liveStudentsHref("active"), { replace: true, scroll: false });
          }
        }}
      >
        <DialogContent>
          <DialogTitle>{text.createCard}</DialogTitle>
          <DialogDescription>{text.createCardHint}</DialogDescription>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <label className="grid gap-1">
              {text.sheet.fields.name}
              <Input
                required
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button variant="primary" type="submit" disabled={busy || !name.trim()}>
              {text.sheet.save}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
