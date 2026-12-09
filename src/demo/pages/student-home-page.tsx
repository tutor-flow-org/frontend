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

  return (
    <StudentHomeView
      firstName={firstName}
      progress={progress}
      goal={goal}
      goalText={student.goal}
      today={today}
      lessons={lessons}
      trainable={trainable}
      current={
        current
          ? {
              title: current.work.title,
              due: current.assignment.due,
              onReview: current.assignment.status === "wait",
            }
          : null
      }
    />
  );
}
