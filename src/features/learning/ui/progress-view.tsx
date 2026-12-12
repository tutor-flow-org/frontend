import type { StudentProgress } from "../model/progress-types";
import { learnText } from "./learn/learn.ru";
import { ProgressSummary } from "./student-progress/progress-summary";
import { TopicMap } from "./student-progress/topic-map";
import { WeeklyResults } from "./student-progress/weekly-results";
import { WeakTopics } from "./student-progress/weak-topics";
import styles from "./student-progress/student-progress.module.css";

const text = learnText.progress;

export function ProgressView({
  progress,
  trainable,
  unavailable = false,
}: {
  progress: StudentProgress | null;
  unavailable?: boolean;
  trainable: Set<number>;
}) {
  return (
    <div className={styles.root}>
      <header className={styles.heading}>
        <h1>{text.title}</h1>
      </header>
      {progress ? (
        <>
          <ProgressSummary progress={progress} />
          <TopicMap progress={progress} trainable={trainable} />
          <div className={styles.bottom}>
            <WeeklyResults points={progress.trend} />
            <WeakTopics progress={progress} trainable={trainable} />
          </div>
        </>
      ) : (
        <section className={styles.card}>
          <div className={styles.empty}>
            <h2>{unavailable ? "Статистика прогресса — скоро" : text.noProgress}</h2>
            <p>
              {unavailable
                ? "Сбор статистики пока не подключён. Выполненные работы доступны в разделе «Задания»."
                : text.noProgressNote}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
