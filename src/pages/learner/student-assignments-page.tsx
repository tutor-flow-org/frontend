import { ArrowRight, BookOpen, ChevronRight, Clock3, ListChecks, NotebookPen } from "lucide-react";
import { useSearch } from "@/app/router";
import { studentRoutes } from "@/config/routes";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { Tabs } from "@/shared/cabinet/ui/tabs";
import { useZonedNow } from "@/shared/dates/use-zoned-now";
import type { CabinetCard } from "@/features/students/api/students";
import type { StudentWork } from "@/features/assignments/api/works";
import { canContinueWork } from "@/features/learning/model/next-step";
import {
  getStage,
  stageLink,
  stages,
  queue,
  queueEntry,
  type Stage,
} from "@/features/learner/assignments/queue";
import styles from "@/features/learner/assignments/queue.module.css";

const empty = {
  active: "Здесь появятся задания от репетитора.",
  waiting: "Здесь появятся работы, которые вы сдали на проверку.",
  graded: "Здесь появятся результаты после публикации репетитором.",
};

function PracticeShelf() {
  return (
    <section className={styles.shelf} aria-label="Тренажёры">
      <div className={styles.heading}>
        <h2>Тренажёры</h2>
        <span>Русский язык ЕГЭ без оценки</span>
      </div>
      <div className={styles.trainers}>
        {[
          [4, "Ударения"],
          [5, "Паронимы"],
          [17, "Запятые"],
        ].map(([id, name]) => (
          <CabinetLink key={id} href={studentRoutes.tasks + "?practice=" + id}>
            <strong>{name}</strong>
            <span>ЕГЭ № {id}</span>
            <b>
              Попробовать <ArrowRight size={16} />
            </b>
            {id === 4 ? (
              <img alt="" src="/student-tasks/fennec-headphones.webp" />
            ) : (
              <i aria-hidden="true">{id === 5 ? "Аа" : ","}</i>
            )}
          </CabinetLink>
        ))}
      </div>
    </section>
  );
}

export function StudentAssignmentsPage({
  cards,
  works,
  timezone,
}: {
  cards: CabinetCard[];
  works: StudentWork[];
  timezone: string;
}) {
  const stage = getStage(new URLSearchParams(useSearch()).get("status"));
  const { today, instant } = useZonedNow(timezone);
  const groups = queue(works, instant);
  const entries = groups[stage];
  const subjects = new Set(cards.map((c) => c.subject).filter(Boolean));
  return (
    <div className={styles.root}>
      <header className={styles.heading}>
        <h1>Задания</h1>
        {subjects.size === 1 && (
          <span>
            <BookOpen size={16} />
            {[...subjects][0]}
          </span>
        )}
      </header>
      <Tabs
        label="Статус заданий"
        selectedId={stage}
        items={(Object.keys(stages) as Stage[]).map((id) => ({
          id,
          label: stages[id],
          href: stageLink(id),
          count: groups[id].length,
        }))}
      />
      <section aria-label={stages[stage]} className={styles.list}>
        {!entries.length && <p className={styles.empty}>{empty[stage]}</p>}
        {entries.map((work, index) => {
          const { href, info, status, action, type } = queueEntry(
            work,
            stage,
            instant,
            timezone,
            today,
          );
          const t = work.next_test;
          const teacher = cards.find((c) => c.id === work.card_id)?.teacherName;
          const Icon = t?.paper ? NotebookPen : BookOpen;
          if (!index && stage === "active" && canContinueWork(work, instant))
            return (
              <article key={work.id} className={styles.hero}>
                <div className={styles.meta}>
                  <b>
                    <ListChecks size={17} />
                    {type}
                  </b>
                  <span>
                    <Clock3 size={15} />
                    {status}
                  </span>
                </div>
                <div>
                  <h2>{work.title}</h2>
                  {teacher && <p>{teacher}</p>}
                </div>
                <div className={styles.actions}>
                  <CabinetLink href={href}>
                    {action}
                    <ArrowRight size={19} />
                  </CabinetLink>
                  {t && !t.paper && (
                    <div>
                      {info}
                      <div className={styles.segments} aria-hidden="true">
                        {Array.from({ length: Math.min(t.total, 12) }, (_, i) => (
                          <i
                            key={i}
                            style={
                              {
                                "--amount":
                                  Math.max(
                                    0,
                                    Math.min(
                                      1,
                                      (t.answered / Math.max(1, t.total)) * Math.min(t.total, 12) -
                                        i,
                                    ),
                                  ) *
                                    100 +
                                  "%",
                              } as React.CSSProperties
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <img src="/student-tasks/checklist-600.webp" alt="" />
              </article>
            );
          return (
            <CabinetLink key={work.id} href={href} className={styles.row}>
              <i className={t?.paper ? styles.paper : undefined}>
                <Icon size={22} />
              </i>
              <span>
                <strong>{work.title}</strong>
                <small>
                  {status}
                  {cards.length > 1 && teacher ? " — " + teacher : ""}
                </small>
              </span>
              <b>{info}</b>
              <ChevronRight size={18} />
            </CabinetLink>
          );
        })}
      </section>
      {stage === "active" && <PracticeShelf />}
    </div>
  );
}
