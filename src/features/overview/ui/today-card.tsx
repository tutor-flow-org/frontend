import { ArrowRight, Check, CircleMinus } from "lucide-react";
import { useState } from "react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { Person } from "../../../shared/cabinet/model/types";
import type { LessonRow } from "../../../shared/cabinet/model/types";
import { formatCountdown } from "../../../shared/cabinet/model/format";
import { lessonMark, type LessonMark } from "../model/overview";
import { Avatar } from "../../../shared/cabinet/ui/avatar";
import { Button } from "../../../shared/cabinet/ui/button";
import { OverviewSection } from "./overview-section";
import { addDays, formatDayMonth } from "../../../shared/dates/dates";
import { cx } from "../../../shared/cabinet/ui/cx";
import { useNotifier } from "../../../shared/cabinet/ui/notifications";
import styles from "./overview.module.css";

const text = cabinet.teacher.overview.today;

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
            {[lesson.goal, lesson.durationMin ? `${lesson.durationMin}\u00a0мин` : ""]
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
            {[lesson.goal, lesson.durationMin ? `${lesson.durationMin}\u00a0мин` : ""]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
      </button>
      <div className={styles.nextActions}>
        <span className={styles.countdown}>
          {lesson.minutes <= 0 ? "Сейчас" : formatCountdown(lesson.minutes)}
        </span>
        <Button variant="lime" className={styles.detailsButton} onClick={onJoin}>
          {joinLabel ?? text.join}
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

type Props = {
  lessons: { today: LessonRow[]; tomorrow: LessonRow[] };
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
        <p className="m-0 py-4 text-base font-extrabold">{text.empty}</p>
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
