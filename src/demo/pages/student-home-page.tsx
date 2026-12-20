import { formatDayMonth } from "../../shared/dates/dates";
import { getSchedule, getStudent } from "../data";
import { useStudents } from "../data/use-students";
import { demoStudentId } from "../fixtures/student";
import { studentHomeLessons } from "../fixtures/student-home";
import {
  mainStudentAssignment,
  upcomingStudentHomeLessons,
} from "../../features/learning/model/student-home";
import { goals, useStudentProgress } from "../tasks/learner";
import { useLibrary } from "../tasks/library";
import { practiceNumbers } from "../tasks/practice";
import { ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing } from "lucide-react";
import { navigate } from "../../app/router";
import { studentRoutes } from "../../config/routes";
import { growthShare } from "../../features/learning/model/student-home";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { learnText } from "../../features/learning/ui/learn/learn.ru";
import styles from "./student-preparation.module.css";
import { StudentHomeView } from "../../features/learning/ui/student-home-view";

/** Демо-главная: прежние прогресс и выдачи в новой композиции (STUDENT-MAIN-UI-1/2). */
export function StudentHomePage() {
  useStudents();
  const student = getStudent(demoStudentId);
  const progress = useStudentProgress(demoStudentId);
  const { works, assignments } = useLibrary();
  const { today, now } = getSchedule();
  const goal = goals[demoStudentId];
  const firstName = student.name.split(" ")[0] ?? student.name;
  const current = mainStudentAssignment(demoStudentId, assignments, works);
  const lessons = upcomingStudentHomeLessons(demoStudentId, studentHomeLessons, today, now);
  const trainable = practiceNumbers(goal?.kind === "exam" ? goal.exam : "ege-russian");

  const text = learnText.studentMain;
  const goalText = student.goal;
  return (
    <StudentHomeView
      firstName={firstName}
      today={today}
      lessons={lessons}
      tasks={
        current
          ? [
              {
                title: current.work.title,
                subject: "Задание",
                description: current.assignment.due
                  ? text.due(formatDayMonth(current.assignment.due))
                  : "Без срока",
                href: studentRoutes.tasks,
                status: current.assignment.status === "wait" ? "pending" : "active",
              },
            ]
          : []
      }
    >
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
    </StudentHomeView>
  );
}
