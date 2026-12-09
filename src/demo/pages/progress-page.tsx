import { demoStudentId } from "../fixtures/student";
import { goals, useStudentProgress } from "../tasks/learner";
import { practiceNumbers } from "../tasks/practice";
import { ProgressView } from "../../features/learning/ui/progress-view";

/** STUDENT-PROGRESS-UI-1/2: новый UI, прежние прогресс, цели и банк тренировок. */
export function ProgressPage() {
  const progress = useStudentProgress(demoStudentId);
  const goal = goals[demoStudentId];
  const trainable = goal?.kind === "exam" ? practiceNumbers(goal.exam) : new Set<number>();
  return <ProgressView progress={progress} trainable={trainable} />;
}
