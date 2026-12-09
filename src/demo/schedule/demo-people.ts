import { cabinet } from "../../shared/cabinet/content/cabinet.ru";
import { getStudent } from "../data";
import { formatRubles, formatSigned } from "../../shared/cabinet/model/format";
import { paymentStatus } from "../../features/students/model/students";
import type { SchedulePeople } from "../../features/scheduling/ui/schedule-people";

const next = cabinet.teacher.schedule.next;

export const demoPeople: SchedulePeople = {
  personOf: (lesson) => {
    const student = getStudent(lesson.studentId);
    return {
      name: student.name,
      initials: student.initials,
      color: student.color,
      goal: student.goal,
      payment: paymentStatus(student),
    };
  },
  factsOf: (lesson) => {
    const student = getStudent(lesson.studentId);
    return [
      { label: next.topic, value: student.recentLessons[0]?.topic ?? next.none },
      { label: next.homework, value: student.recentLessons[0]?.homework?.title ?? next.none },
      {
        label: next.balance,
        value: student.balance === 0 ? formatRubles(0) : formatSigned(student.balance),
      },
      { label: next.note, value: student.note },
    ];
  },
};
