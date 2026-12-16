import type { ReactNode } from "react";
import type { StudentGoal, StudentProgress } from "../model/progress-types";
import type { StudentHomeLesson } from "../model/student-home";
import { ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, FileText } from "lucide-react";
import { navigate } from "../../../app/router";
import { studentRoutes } from "../../../config/routes";
import { formatDayMonth } from "../../../shared/dates/dates";
import { growthShare } from "../model/student-home";
import { CabinetLink } from "../../../shared/cabinet/ui/cabinet-link";
import { learnText } from "./learn/learn.ru";
import { StudentLessons } from "./student-main/student-lessons";
import styles from "./student-main/student-main.module.css";

const text = learnText.studentMain;

export type StudentHomeViewProps = {
  firstName: string;
  heading?: string;
  progress: StudentProgress | null;
  goal?: StudentGoal;
  goalText: string;
  current: { title: string; due: string | null; onReview: boolean; href?: string } | null;
  today: string;
  lessons: StudentHomeLesson[];
  trainable: Set<number>;
  progressUnavailable?: boolean;
  scheduleHref?: string;
  lessonsStatus?: ReactNode;
  assignmentsStatus?: ReactNode;
  children?: ReactNode;
};

/** Общая разметка прежней главной для API и демонстрации. */
export function StudentHomeView({
  firstName,
  heading,
  progress,
  goal,
  goalText,
  current,
  today,
  lessons,
  trainable,
  progressUnavailable = false,
  scheduleHref,
  lessonsStatus,
  assignmentsStatus,
  children,
}: StudentHomeViewProps) {
  return (
    <div className={styles.root}>
      <section className={styles.hero} aria-labelledby="student-greeting">
        <h1 id="student-greeting">
          {heading ?? learnText.home.greeting(firstName)}
          <svg viewBox="0 0 520 22" preserveAspectRatio="none" aria-hidden="true">
            <path d="M8 13C152 0 364 0 510 12" />
          </svg>
        </h1>
        <svg className={styles.heroRays} viewBox="0 0 80 60" fill="none" aria-hidden="true">
          <path d="m10 30 17 13m9-33 8 22m20-29 1 23" />
        </svg>
        <div className={styles.heroArt} aria-hidden="true">
          <span />
          <img
            src="/student-main/planner.webp"
            srcSet="/student-main/planner-600.webp 600w, /student-main/planner.webp 1200w"
            sizes="(max-width: 720px) 280px, 410px"
            width="1200"
            height="675"
            alt=""
            fetchPriority="high"
            decoding="async"
            draggable="false"
          />
        </div>
      </section>

      <div className={progressUnavailable ? undefined : styles.topCards}>
        {!progressUnavailable && (
          <section
            className={`${styles.card} ${styles.preparation}`}
            aria-labelledby="preparation-heading"
          >
            <h2 id="preparation-heading">{text.preparation}</h2>
            {progress ? (
              <div className={styles.planProgress}>
                <div
                  className={styles.planBar}
                  role="progressbar"
                  aria-label={text.preparation}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress.readiness}
                >
                  <span style={{ width: `${progress.readiness}%` }} />
                </div>
                <b>{progress.readiness}%</b>
              </div>
            ) : (
              <p className={styles.empty}>{text.noProgress}</p>
            )}
            <p className={styles.goal}>
              <CalendarDays aria-hidden="true" />
              {goal?.kind === "exam" && progress
                ? text.examLine(progress.title, goal.daysLeft ?? 0)
                : goal?.kind === "topics"
                  ? goal.title
                  : goalText}
            </p>
            <CabinetLink href={studentRoutes.trainer} className={styles.primary}>
              {text.continue}
              <ArrowRight aria-hidden="true" />
            </CabinetLink>
          </section>
        )}
        <section
          className={`${styles.card} ${styles.assignments}`}
          aria-labelledby="assignments-heading"
        >
          <h2 id="assignments-heading">{text.assignments}</h2>
          {assignmentsStatus ??
            (current ? (
              <div className={styles.assignment}>
                <span className={styles.assignmentIcon}>
                  <FileText aria-hidden="true" />
                </span>
                <div className={styles.assignmentInfo}>
                  <b>{current.title}</b>
                  <span>{current.due ? text.due(formatDayMonth(current.due)) : "Без срока"}</span>
                  {current.onReview && <small>{text.onReview}</small>}
                </div>
                <CabinetLink
                  href={current.href ?? studentRoutes.tasks}
                  className={styles.secondary}
                >
                  {current.href ? "Открыть работу" : text.open}
                  <ArrowRight aria-hidden="true" />
                </CabinetLink>
              </div>
            ) : (
              <div className={styles.empty}>
                <p>
                  {progressUnavailable ? "Нет работ, которые нужно начать." : text.emptyAssignments}
                </p>
                <CabinetLink className={styles.textLink} href={studentRoutes.tasks}>
                  {text.allAssignments}
                  <ArrowRight aria-hidden="true" />
                </CabinetLink>
              </div>
            ))}
        </section>
      </div>

      <StudentLessons
        lessons={lessons}
        today={today}
        scheduleHref={scheduleHref}
        status={lessonsStatus}
      />

      {!progressUnavailable && (
        <section className={`${styles.card} ${styles.growth}`} aria-labelledby="growth-heading">
          <header className={styles.sectionHeader}>
            <span className={styles.sectionIcon}>
              <ChartNoAxesColumnIncreasing aria-hidden="true" />
            </span>
            <div>
              <h2 id="growth-heading">{text.growth}</h2>
              <p>{text.growthHint}</p>
            </div>
          </header>
          {!progress || progress.weak.length === 0 ? (
            <p className={styles.empty}>{learnText.home.weakEmpty}</p>
          ) : (
            <ul className={styles.growthList}>
              {progress.weak.map((unit) => {
                const share = growthShare(unit);
                const content = (
                  <>
                    <b>{unit.label}</b>
                    <span className={styles.growthBar} aria-hidden="true">
                      <span style={{ width: `${share}%` }} />
                    </span>
                    <span className={styles.growthPercent}>{share}%</span>
                  </>
                );
                return (
                  <li key={unit.key}>
                    {unit.number !== undefined && trainable.has(unit.number) ? (
                      <button
                        type="button"
                        className={styles.growthRow}
                        aria-label={`${text.train(unit.label)}, ${share}%`}
                        onClick={() =>
                          navigate(`${studentRoutes.trainer}?mode=number&number=${unit.number}`)
                        }
                      >
                        {content}
                      </button>
                    ) : (
                      <div className={styles.growthRow}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {children}
    </div>
  );
}
