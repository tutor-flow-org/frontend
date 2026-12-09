import { createContext, useContext } from "react";
import type {
  PaymentStatus,
  ScheduleLesson,
  StudentColor,
} from "../../../shared/cabinet/model/types";

/** Кто на уроке — то, что нужно представлениям расписания. Демо берёт это из тестовых учеников, рабочая сборка — из карточек и уроков API. */
export type LessonPerson = {
  name: string;
  initials: string;
  color: StudentColor;
  goal: string;
  payment: PaymentStatus | null;
};
export type LessonFact = { label: string; value: string };

export type SchedulePeople = {
  personOf: (lesson: ScheduleLesson) => LessonPerson;
  /** Подробности ближайшего урока в виде «День». */
  factsOf: (lesson: ScheduleLesson) => LessonFact[];
};

export const SchedulePeopleContext = createContext<SchedulePeople | null>(null);

export function useSchedulePeople(): SchedulePeople {
  const people = useContext(SchedulePeopleContext);
  if (!people) throw new Error("SchedulePeopleContext is missing");
  return people;
}
