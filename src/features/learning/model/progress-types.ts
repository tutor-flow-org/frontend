import type { HomeworkPoint } from "../../students/model/student-tasks";
import type { ExamId, SubjectId } from "./task-types";

export type StudentGoal =
  | { kind: "exam"; exam: ExamId; daysLeft?: number }
  | { kind: "topics"; subject: SubjectId; title: string; topics: string[] };

export type Level = 0 | 1 | 2 | 3;
export type Tally = { correct: number; total: number };
export type Evidence = Record<string, Tally>;

export type Unit = {
  key: string;
  label: string;
  number?: number;
  points: number;
  correct: number;
  total: number;
  level: Level | null;
};

export type StudentProgress = {
  mode: StudentGoal["kind"];
  title: string;
  units: Unit[];
  mastered: number;
  /** Доля «готовности» — взвешенная по баллам точность; непройденное считается за ноль. */
  readiness: number;
  forecast: { score: number; max: number } | null;
  accuracy: number | null;
  weak: Unit[];
  trend: HomeworkPoint[];
};
