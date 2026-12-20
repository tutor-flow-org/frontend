import { useLibrary } from "../tasks/library";
import { useState } from "react";
import {
  getCurrentMonth,
  getFinanceOverview,
  getSchedule,
  getTeacherOverview,
  getStudent,
} from "../data";
import type { ScheduleLesson } from "../../shared/cabinet/model/types";
import { LessonSheet } from "../schedule/lesson-sheet";
import { AttentionCard } from "../../features/overview/ui/attention-card";
import { MainHeading } from "../../features/overview/ui/main-heading";
import styles from "../../features/overview/ui/overview.module.css";
import { OverviewHighlights } from "../../features/overview/ui/overview-highlights";
import { TodayCard } from "../../features/overview/ui/today-card";
import { WeekCard } from "../../features/overview/ui/week-card";

export function OverviewPage() {
  const data = getTeacherOverview();
  const waiting = useLibrary().assignments.filter((item) => item.status === "wait").length;
  const schedule = getSchedule();
  // Та же карточка урока, что в расписании (OVERVIEW-4).
  const [selected, setSelected] = useState<ScheduleLesson | null>(null);
  const openLesson = (id: string) =>
    setSelected(schedule.lessons.find((lesson) => lesson.id === id) ?? null);

  return (
    <>
      <div className={styles.page}>
        <MainHeading today={schedule.today} />
        <OverviewHighlights
          data={data}
          waiting={waiting}
          debtorCount={getFinanceOverview(getCurrentMonth()).debtors.length}
        />
        <div className={styles.columns}>
          <TodayCard
            personOf={(lesson) => getStudent(lesson.studentId)}
            lessons={{ today: data.today, tomorrow: data.tomorrow }}
            today={schedule.today}
            onOpen={openLesson}
          />
          <div className={styles.right}>
            <AttentionCard items={data.attention} />
            <WeekCard week={data.week} today={schedule.today} />
          </div>
        </div>
      </div>
      <LessonSheet lesson={selected} onClose={() => setSelected(null)} />
    </>
  );
}
