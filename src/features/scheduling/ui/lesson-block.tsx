import { Check } from "lucide-react";
import type { ScheduleLesson } from "../../../shared/cabinet/model/types";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import { cx } from "../../../shared/cabinet/ui/cx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/kit/tooltip";
import { isCancelled, lessonSummary, lessonTime } from "./lesson-meta";
import { useSchedulePeople } from "./schedule-people";
import { lessonColorStyle } from "./schedule-style";
import styles from "./schedule.module.css";

type Props = {
  lesson: ScheduleLesson;
  past: boolean;
  position: { top: string; height: string; left: string; width: string };
  onOpen: (lesson: ScheduleLesson) => void;
};

export function LessonBlock({ lesson, past, position, onOpen }: Props) {
  const student = useSchedulePeople().personOf(lesson);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cx(styles.block, past && styles.past, isCancelled(lesson) && styles.cancelled)}
          style={{ ...lessonColorStyle(student), ...position }}
          onClick={() => onOpen(lesson)}
          aria-label={lessonSummary(lesson, student)}
        >
          <span className={styles.blockName}>
            {lesson.type === "group"
              ? (lesson.groupTitle ?? "Несколько учеников")
              : student.name.split(" ")[0]}
          </span>
          <span className={styles.blockTime}>{lessonTime(lesson)}</span>
          {lesson.status === "completed" && (
            <Check size={14} className={styles.complete} aria-hidden="true" />
          )}
          {student.payment === "debt" && (
            <span className={styles.blockDebt}>{cabinet.teacher.schedule.pay.debt}</span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent>{lessonSummary(lesson, student)}</TooltipContent>
    </Tooltip>
  );
}
