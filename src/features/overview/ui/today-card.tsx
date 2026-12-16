import { ArrowRight, Check, CircleMinus } from "lucide-react";
import { useState } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { Person } from "../../../shared/cabinet/model/types";
import type { FreeWindowLink, LessonRow } from "../../../shared/cabinet/model/types";
import { formatCountdown } from "../../../shared/cabinet/model/format";
import { lessonMark, type LessonMark } from "../model/overview";
import { Avatar } from "../../../shared/cabinet/ui/avatar";
import { Button } from "../../../shared/cabinet/ui/button";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import { OverviewSection } from "./overview-section";
import { addDays, formatDayMonth } from "../../../shared/dates/dates";
import { cx } from "../../../shared/cabinet/ui/cx";
import { useNotifier } from "../../../shared/cabinet/ui/notifications";
import styles from "./overview.module.css";
import { scheduleHref } from "../../scheduling/ui/use-schedule-url";

const text = cabinet.teacher.overview.today;
const MAX_FREE_WINDOWS = 3;

type PersonOf = (lesson: LessonRow) => Pick<Person, "name" | "initials" | "color">;

type LineProps = {
  personOf: PersonOf;
  lesson: LessonRow;
  mark: LessonMark;
  onOpen: (id: string) => void;
  onMark: (id: string) => void;
};

function LessonLine({ lesson, mark, onOpen, onMark, personOf }: LineProps) {
  const student = personOf(lesson);
  return (
    <li className={cx(styles.line, mark === "marked" && "opacity-60")}>
      <button
        type="button"
        className={styles.lessonButton}
        aria-label={text.openLesson(student.name, lesson.time)}
        onClick={() => onOpen(lesson.id)}
      >
        <span className={styles.lessonTime}>{lesson.time}</span>
        <Avatar initials={student.initials} color={student.color} />
        <span className={styles.person}>
          <b>{student.name}</b>
          <small>
            {[lesson.goal, lesson.durationMin ? `${lesson.durationMin} мин` : ""]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
      </button>
      {mark === "toMark" && (
        <Button size="sm" onClick={() => onMark(lesson.id)}>
          {text.mark}
        </Button>
      )}
      {mark === "marked" && (
        <Check size={16} className="flex-none text-muted-foreground" aria-label={text.doneLabel} />
      )}
      {mark === "notHeld" && (
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          <CircleMinus size={16} aria-hidden="true" />
          Не состоялось
        </span>
      )}
    </li>
  );
}

function NextLesson({
  lesson,
  onOpen,
  onJoin,
  personOf,
  joinLabel,
}: {
  joinLabel?: string;
  personOf: PersonOf;
  lesson: LessonRow;
  onOpen: (id: string) => void;
  onJoin: () => void;
}) {
  const student = personOf(lesson);
  return (
    <li className={styles.next}>
      <button
        type="button"
        className={styles.lessonButton}
        aria-label={text.openLesson(student.name, lesson.time)}
        onClick={() => onOpen(lesson.id)}
      >
        <span className={styles.lessonTime}>{lesson.time}</span>
        <Avatar initials={student.initials} color={student.color} />
        <span className={styles.person}>
          <b>{student.name}</b>
          <small>
            {[lesson.goal, lesson.durationMin ? `${lesson.durationMin} мин` : ""]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
      </button>
      <div className={styles.nextActions}>
        <span className={styles.countdown}>{formatCountdown(lesson.minutes)}</span>
        <Button variant="lime" className={styles.detailsButton} onClick={onJoin}>
          {joinLabel ?? text.join}
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

function EmptyToday({ windows, today }: { windows: FreeWindowLink[]; today: string }) {
  return (
    <div className="py-4">
      <p className="m-0 text-base font-extrabold">{text.empty}</p>
      {windows.length > 0 && (
        <>
          <p className="m-0 mt-3 text-sm font-semibold text-muted-foreground">{text.freeTitle}</p>
          <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
            {windows.slice(0, MAX_FREE_WINDOWS).map((window) => (
              <li key={window.label}>
                <CabinetLink
                  href={scheduleHref("day", window.date, today)}
                  className="inline-flex rounded-full border border-border px-3 py-1.5 text-sm font-bold text-foreground no-underline tabular-nums transition-colors hover:bg-secondary"
                >
                  {window.label}
                </CabinetLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type Props = {
  lessons: { today: LessonRow[]; tomorrow: LessonRow[] };
  freeWindows: FreeWindowLink[];
  today: string;
  onOpen: (id: string) => void;
  personOf: PersonOf;
  markedIds?: string[];
  joinLabel?: string;
  showIcon?: boolean;
  onMark?: (id: string) => void;
  onJoin?: (id: string) => void;
};

export function TodayCard({
  lessons,
  freeWindows,
  today,
  onOpen,
  personOf,
  onMark,
  onJoin,
  markedIds = [],
  joinLabel,
  showIcon = false,
}: Props) {
  const { notify, notifySoon } = useNotifier();
  const [marked, setMarked] = useState<string[]>([]);
  const nextIndex = lessons.today.findIndex(
    (lesson) => !lesson.past && (!lesson.outcome || lesson.outcome === "scheduled"),
  );

  const markDone = (id: string) => {
    if (onMark) {
      onMark(id);
      return;
    }
    setMarked((current) => [...current, id]);
    notify(cabinet.teacher.overview.attention.lessonDone);
  };

  const line = (lesson: LessonRow) => (
    <LessonLine
      key={lesson.id}
      personOf={personOf}
      lesson={lesson}
      mark={lessonMark(lesson, [...marked, ...markedIds])}
      onOpen={onOpen}
      onMark={markDone}
    />
  );

  return (
    <OverviewSection title={text.title} icon={showIcon ? "upcoming-lessons" : undefined}>
      <h3 className={styles.day}>{cabinet.teacher.overview.mainDate(formatDayMonth(today))}</h3>
      {lessons.today.length === 0 ? (
        <EmptyToday windows={freeWindows} today={today} />
      ) : (
        <ul className={styles.timeline}>
          {lessons.today.map((lesson, index) =>
            index === nextIndex ? (
              <NextLesson
                key={lesson.id}
                lesson={lesson}
                personOf={personOf}
                joinLabel={joinLabel}
                onOpen={onOpen}
                onJoin={() => (onJoin ? onJoin(lesson.id) : notifySoon(text.join))}
              />
            ) : (
              line(lesson)
            ),
          )}
        </ul>
      )}
      {lessons.tomorrow.length > 0 && (
        <>
          <h3 className={cx(styles.day, styles.tomorrow)}>
            {cabinet.teacher.overview.nextDate(formatDayMonth(addDays(today, 1)))}
          </h3>
          <ul className={styles.timeline}>{lessons.tomorrow.map(line)}</ul>
        </>
      )}
    </OverviewSection>
  );
}
