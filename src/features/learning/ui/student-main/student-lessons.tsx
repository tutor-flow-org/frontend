import { BookOpen, Calculator, CalendarDays, ArrowRight } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { addDays, formatDayMonth } from "../../../../shared/dates/dates";
import type { StudentHomeLesson } from "../../model/student-home";
import { LessonJoinLink } from "../../../scheduling/ui/lesson-join-link";
import { CabinetLink } from "../../../../shared/cabinet/ui/cabinet-link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/kit/dialog";
import { learnText } from "../learn/learn.ru";
import styles from "./student-main.module.css";

const text = learnText.studentMain;

function Lesson({ lesson, today }: { lesson: StudentHomeLesson; today: string }) {
  const day =
    lesson.date === today
      ? text.today
      : lesson.date === addDays(today, 1)
        ? text.tomorrow
        : formatDayMonth(lesson.date);
  const Icon = lesson.kind === "math" ? Calculator : BookOpen;
  return (
    <li className={styles.lesson}>
      <time className={styles.lessonTime} dateTime={`${lesson.date}T${lesson.start}`}>
        <span>{day}</span>
        <b>{lesson.start}</b>
      </time>
      <span className={styles.subjectIcon}>
        <Icon aria-hidden="true" />
      </span>
      <span className={styles.lessonPerson}>
        {lesson.href ? (
          <CabinetLink
            href={lesson.href}
            className="font-bold text-primary underline-offset-2 hover:underline"
          >
            {lesson.subject}
          </CabinetLink>
        ) : (
          <b>{lesson.subject}</b>
        )}
        <span>{lesson.teacher}</span>
        <LessonJoinLink
          url={lesson.meetingUrl}
          className="w-fit max-w-full whitespace-normal text-left"
        />
      </span>
    </li>
  );
}

export function StudentLessons({
  lessons,
  today,
  scheduleHref,
  status,
}: {
  lessons: StudentHomeLesson[];
  today: string;
  scheduleHref?: string;
  status?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section
      className={`${styles.card} ${styles.lessons}`}
      aria-labelledby="student-lessons-heading"
    >
      <header className={styles.sectionHeader}>
        <span className={styles.sectionIcon}>
          <CalendarDays aria-hidden="true" />
        </span>
        <h2 id="student-lessons-heading">{text.lessons}</h2>
        {scheduleHref ? (
          <CabinetLink href={scheduleHref} className={styles.textLink}>
            {text.allLessons}
            <ArrowRight aria-hidden="true" />
          </CabinetLink>
        ) : (
          <button
            ref={trigger}
            type="button"
            className={styles.textLink}
            onClick={() => setOpen(true)}
          >
            {text.allLessons}
            <ArrowRight aria-hidden="true" />
          </button>
        )}
      </header>
      {status ??
        (lessons.length === 0 ? (
          <p className={styles.empty}>{text.noLessons}</p>
        ) : (
          <ul className={styles.lessonList}>
            {lessons.slice(0, 2).map((lesson) => (
              <Lesson key={lesson.id} lesson={lesson} today={today} />
            ))}
          </ul>
        ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={styles.lessonsDialog}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{text.allLessons}</DialogTitle>
            <DialogDescription>{text.lessonsDescription}</DialogDescription>
          </DialogHeader>
          {lessons.length === 0 ? (
            <p className={styles.empty}>{text.noLessons}</p>
          ) : (
            <ul className={styles.dialogList}>
              {lessons.map((lesson) => (
                <Lesson key={lesson.id} lesson={lesson} today={today} />
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
