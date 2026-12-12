import type { LiveLesson } from "../../api/lessons";
import type { TeacherCard } from "../../../students/api/students";
import { cabinet } from "../../../../shared/cabinet/content/cabinet.ru";
import { cardColor } from "../../../../shared/cabinet/model/card-color";
import { initialsOf } from "../../../students/model/new-student";
import type { SchedulePeople } from "../schedule-people";

const text = cabinet.teacher.schedule.live;

/** Кто на уроке в рабочей сборке: имя и цвет — из карточки, подпись — тема урока. Оплат на сервере нет. */
export function livePeople(
  lessons: Map<string, LiveLesson>,
  cards: Map<string, TeacherCard>,
): SchedulePeople {
  return {
    personOf: (lesson) => {
      const card = cards.get(lesson.studentId);
      const live = lessons.get(lesson.id);
      const name =
        live?.group?.name ??
        ((live?.participants?.length ?? 0) > 1
          ? live!.participants!.map((person) => person.name).join(", ")
          : card?.name) ??
        text.unknownStudent;
      return {
        name,
        initials: initialsOf(name),
        color: cardColor(lesson.studentId),
        goal: lessons.get(lesson.id)?.title ?? "",
        payment: null,
      };
    },
    factsOf: (lesson) => {
      const live = lessons.get(lesson.id);
      if (!live) return [];
      return [
        { label: text.facts.preparation, value: live.preparation },
        { label: text.facts.note, value: live.privateNote },
        { label: text.facts.reason, value: live.outcomeReason },
      ].filter((fact): fact is { label: string; value: string } => Boolean(fact.value));
    },
  };
}
