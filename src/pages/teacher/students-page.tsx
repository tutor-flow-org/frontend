import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { navigate } from "../../app/router";
import { teacherRoutes } from "../../config/routes";
import "@fontsource/nunito/900.css";
import { List, Search, Table2, UserPlus, Users } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/kit/toggle-group";
import { StudentsJournal, type JournalPeriod } from "../../features/students/ui/students-journal";
import { useMobileCabinet } from "@/shared/cabinet/use-cabinet-menu";
import layout from "../../features/students/ui/teacher/directory.module.css";
import { useJournal } from "../../features/students/ui/teacher/use-journal";
import { useSession } from "../../shared/cabinet/session/session-context";
import {
  Archive as PhArchive,
  CloudSlash as PhCloudSlash,
  MagnifyingGlass as PhMagnifyingGlass,
  UserPlus as PhUserPlus,
} from "@phosphor-icons/react";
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
import { StudentRow } from "../../features/students/ui/teacher/students-table";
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
  const mobile = useMobileCabinet();
  const [chosenView, setView] = useState<"journal" | "list" | null>(null);
  const view = chosenView ?? (mobile ? "list" : "journal");
  const [period, setPeriod] = useState<JournalPeriod>(14);
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");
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

  const data = state.kind === "ready" ? state.data : null;
  const journal = useJournal(data ? [...data.active, ...data.archived] : [], timezone, period);
  const byId = new Map(journal.rows.map((row) => [row.id, row]));
  function summary(card: TeacherCard) {
    return {
      row: byId.get(card.id)!,
      today: journal.today,
      timezone,
      period,
      scheduleLoaded: journal.scheduleLoaded,
      worksLoaded: journal.worksLoaded,
    };
  }
  function profile(card: TeacherCard | null, inline = false) {
    return (
      <StudentSheet
        card={card}
        summary={card ? summary(card) : undefined}
        expand={inline && card ? () => go({ studentId: card.id }) : undefined}
        onClose={() => go({ studentId: null })}
        onCloseAutoFocus={restoreFocus}
        onChanged={(changed) => void update((current) => placeCard(current, changed))}
        onDeleted={(id) => {
          void update((current) => ({
            active: current.active.filter((item) => item.id !== id),
            archived: current.archived.filter((item) => item.id !== id),
          }));
          go({ studentId: null });
        }}
      />
    );
  }

  const create = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const card = await studentsApi.create(name, note);
      await update((data) => placeCard(data, card));
      setName("");
      setNote("");
      setQuery("");
      setPicked(card.id);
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
      aria-label={text.createCard}
      icon={UserPlus}
      onClick={() => {
        setError("");
        navigate(createStudentHref, { scroll: false });
      }}
      disabled={state.kind !== "ready"}
    >
      {mobile ? "Добавить" : text.createCard}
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
    const sorted = cards.slice().sort((a, b) => a.name.localeCompare(b.name, "ru"));
    const current = sorted.find((card) => card.id === picked) ?? sorted[0]!;
    if (view === "journal")
      return (
        <StudentsJournal
          today={journal.today}
          compact={mobile}
          selectedPeriod={period}
          onPeriod={setPeriod}
          pending={!journal.scheduleLoaded}
          failed={journal.scheduleFailed}
          selectedId={studentId}
          onOpen={(id) => {
            setPicked(id);
            go({ studentId: id });
          }}
          students={sorted.map((card) => byId.get(card.id)!)}
        />
      );
    return (
      <div className={layout.split}>
        <div className={layout.directory} role="group" aria-label={text.listLabel}>
          {sorted.map((card) => (
            <StudentRow
              key={card.id}
              card={card}
              summary={summary(card)}
              selected={!mobile && current.id === card.id}
              onOpen={() => {
                setPicked(card.id);
                if (mobile) go({ studentId: card.id });
              }}
            />
          ))}
        </div>
        {!mobile && profile(current, true)}
      </div>
    );
  };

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
            <ToggleGroupItem value="journal" aria-label="Журнал">
              <Table2 size={15} aria-hidden="true" />
              {!mobile && "Журнал"}
            </ToggleGroupItem>
            <ToggleGroupItem value="list" aria-label="Список">
              <List size={15} aria-hidden="true" />
              {!mobile && "Список"}
            </ToggleGroupItem>
          </ToggleGroup>
          <div className={styles.search}>
            <Search size={16} className="pointer-events-none" aria-hidden="true" />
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

      {journal.failed ? (
        <p role="alert" className={layout.notice}>
          Не удалось загрузить {journal.failed}.{" "}
          <Button size="sm" onClick={journal.retry}>
            Повторить
          </Button>
        </p>
      ) : journal.loading ? (
        <p role="status" className={layout.notice}>
          Загружаем данные журнала…
        </p>
      ) : null}
      {body()}
      <CabinetDetails
        title={
          <span className={layout.groupTitle}>
            <Users size={18} aria-hidden="true" /> Группы и подключения
          </span>
        }
      >
        <CabinetLink href={teacherRoutes.groups}>Группы учеников</CabinetLink>
        <p>
          Откройте полную карточку ученика, чтобы настроить учебные профили и пригласить ученика или
          родителя.
        </p>
      </CabinetDetails>
      {profile(selected)}
      <Dialog
        open={creating && state.kind === "ready"}
        onOpenChange={(open) => {
          if (!busy && !open) {
            setName("");
            setNote("");
            navigate(liveStudentsHref("active"), { replace: true, scroll: false });
          }
        }}
      >
        <DialogContent className={layout.create}>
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
                disabled={busy}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="grid gap-1">
              Личная заметка
              <textarea
                rows={3}
                disabled={busy}
                maxLength={4000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Видна только вам"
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
