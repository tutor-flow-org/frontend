import { Check } from "lucide-react";
import { cabinet } from "../../../shared/cabinet/content/cabinet.ru";
import type { ScheduleData, ScheduleLesson } from "../../../shared/cabinet/model/types";
import { formatLongDay } from "../../../shared/dates/dates";
import { groupByDate, isPast } from "../model/lessons";
import { Avatar } from "../../../shared/cabinet/ui/avatar";
import { cx } from "../../../shared/cabinet/ui/cx";
import { isCancelled, lessonLine, PaymentBadge, RowTime } from "./lesson-meta";
import { useSchedulePeople } from "./schedule-people";
import { lessonColorStyle } from "./schedule-style";
import styles from "./schedule.module.css";

const text = cabinet.teacher.schedule;

type Props = {
  data: ScheduleData;
  lessons: ScheduleLesson[];
  filtered: boolean;
  onOpen: (lesson: ScheduleLesson) => void;
};

export function ListView({ data, lessons, filtered, onOpen }: Props) {
  const people = useSchedulePeople();
  const groups = groupByDate(lessons);

  if (groups.length === 0) {
    return (
      <p className="m-0 rounded-xl border bg-card p-6 text-center text-sm font-semibold text-muted-foreground">
        {filtered ? text.emptyFiltered : text.emptyList}
      </p>
    );
  }

  return (
    <div className={styles.listGroups}>
      {groups.map((group) => (
        <section key={group.date}>
          <h2 className={styles.listDate}>{formatLongDay(group.date)}</h2>
          <div className={styles.listStack}>
            {group.lessons.map((lesson) => {
              const student = people.personOf(lesson);
              const past = isPast(lesson, data.today, data.now);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className={cx(
                    styles.lessonRow,
                    past && styles.lessonRowPast,
                    isCancelled(lesson) && styles.cancelled,
                  )}
                  style={lessonColorStyle(student)}
                  onClick={() => onOpen(lesson)}
                >
                  <RowTime lesson={lesson} className={styles.rowTime} />
                  <span className={styles.rowAvatar}>
                    <Avatar initials={student.initials} color={student.color} />
                  </span>
                  <span className={styles.rowText}>
                    <b>{student.name}</b>
                    <span>{lessonLine(lesson, student.goal)}</span>
                  </span>
                  {lesson.status === "completed" && (
                    <Check size={14} className={styles.complete} aria-hidden="true" />
                  )}
                  {student.payment && student.payment !== "paid" && (
                    <PaymentBadge payment={student.payment} />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
