import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { dayLabel } from "../../model/next-step";
import type { StudentHomeLesson } from "../../model/student-home";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/kit/dialog";
import { learnText } from "../learn/learn.ru";
import styles from "./student-main.module.css";

const text = learnText.studentMain;
function Lesson({
  lesson: l,
  today,
  index,
}: {
  lesson: StudentHomeLesson;
  today: string;
  index: number;
}) {
  const content = (
    <>
      <time
        className={`${styles.when} ${l.kind === "math" || index === 1 ? styles.math : ""}`}
        dateTime={`${l.date}T${l.start}`}
      >
        {dayLabel(l.date, today).replace(/(\d+) (\p{L}{3})\p{L}+/u, "$1 $2")}
        <b>{l.start}</b>
      </time>
      <span>
        <b>{l.subject}</b>
        <small>{l.teacher}</small>
      </span>
    </>
  );
  if (l.meetingUrl)
    return (
      <a href={l.meetingUrl} target="_blank" rel="noopener noreferrer" className={styles.row}>
        {content}
        <span className={styles.join}>Войти</span>
      </a>
    );
  return l.href ? (
    <CabinetLink href={l.href} className={styles.row}>
      {content}
      <ChevronRight size={17} aria-hidden />
    </CabinetLink>
  ) : (
    <div className={styles.row}>{content}</div>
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
  const all = (
    <>
      Все <ChevronRight size={16} aria-hidden />
    </>
  );
  const rows = lessons.map((lesson, index) => (
    <Lesson key={lesson.id} lesson={lesson} index={index} today={today} />
  ));
  const empty = <p className={styles.empty}>{text.noLessons}</p>;
  return (
    <section aria-labelledby="student-lessons-heading">
      <header className={styles.blockTitle}>
        <h2 id="student-lessons-heading">Ближайшие уроки</h2>
        {scheduleHref ? (
          <CabinetLink href={scheduleHref} aria-label={text.allLessons}>
            {all}
          </CabinetLink>
        ) : (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <button type="button" aria-label={text.allLessons}>
                {all}
              </button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{text.allLessons}</DialogTitle>
                <DialogDescription>{text.lessonsDescription}</DialogDescription>
              </DialogHeader>
              <div>{rows.length ? rows : empty}</div>
            </DialogContent>
          </Dialog>
        )}
      </header>
      <div className={styles.box}>{status ?? (rows.length ? rows.slice(0, 2) : empty)}</div>
    </section>
  );
}
