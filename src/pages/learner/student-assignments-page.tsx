import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { CalendarDays, Circle, Zap } from "lucide-react";
import type { CabinetCard } from "../../features/students/api/students";
import type { StudentWork } from "../../features/assignments/api/works";
import { StudentWorksPage } from "../../features/assignments/ui/works/student-works-page";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import styles from "../../features/learning/ui/student-tasks/student-tasks.module.css";

export function StudentAssignmentsPage({
  cards,
  works,
}: {
  cards: CabinetCard[];
  works: StudentWork[];
}) {
  const pending = (work: StudentWork) => (work.tests_submitted ?? 0) > (work.tests_published ?? 0);
  const published = (work: StudentWork) => (work.tests_published ?? 0) > 0;
  const active = works.filter((work) => !work.cancelled_at);
  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1>Задания</h1>
          <p>Работы, которые выдал преподаватель</p>
        </div>
        <dl className={styles.metrics} aria-label="Сводка заданий">
          {[
            {
              label: "Выдано",
              value: active.length,
              Icon: Zap,
              tone: styles.activeMetric,
            },
            {
              label: "На проверке",
              value: active.filter(pending).length,
              Icon: CalendarDays,
              tone: styles.deadlineMetric,
            },
            {
              label: "Есть результат",
              value: active.filter(published).length,
              Icon: Circle,
              tone: styles.notStartedMetric,
            },
          ].map(({ label, value, Icon, tone }) => (
            <div key={label} className={`${styles.metric} ${tone}`}>
              <Icon size={21} aria-hidden="true" />
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <picture className={styles.art}>
          <source
            srcSet="/student-tasks/checklist-600.webp 600w, /student-tasks/checklist.webp 1000w"
            sizes="(max-width: 1279px) 260px, 350px"
            type="image/webp"
          />
          <img
            src="/student-tasks/checklist.webp"
            width="1000"
            height="667"
            alt=""
            decoding="async"
          />
        </picture>
      </header>
      {active.map((work) => (
        <section className={styles.card} key={work.id}>
          <div className={styles.cardHead}>
            <h2>{work.title}</h2>
            <p>
              {pending(work)
                ? "На проверке"
                : published(work)
                  ? "Опубликован результат"
                  : work.content_visible
                    ? "Работа доступна"
                    : "Откроется позже"}
            </p>
          </div>
          <p className={styles.meta}>
            {work.due_at
              ? `Срок: ${new Date(work.due_at).toLocaleDateString("ru-RU")}`
              : "Без срока"}
          </p>
          <CabinetLink
            href={`/student?${new URLSearchParams({ card: work.card_id, work: work.id })}`}
            className="text-sm font-bold text-primary"
          >
            {published(work) ? "Открыть результат" : "Открыть работу"}
          </CabinetLink>
        </section>
      ))}
      {active.length === 0 && (
        <section className={styles.card}>
          <h2>Работ пока нет</h2>
          <p>Здесь появятся задания от преподавателя.</p>
        </section>
      )}
      {cards.map((card) => (
        <CabinetDetails
          key={card.id}
          title={`Подробнее: работы от ${card.teacherName || "преподавателя"}`}
        >
          <StudentWorksPage cardId={card.id} />
        </CabinetDetails>
      ))}
    </div>
  );
}
