import type { ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock3,
  FileText,
  MessageCircle,
  PenLine,
  Sun,
  Video,
} from "lucide-react";
import { studentRoutes } from "@/config/routes";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { StudentFennec } from "@/shared/cabinet/ui/student-fennec";
import { formatLongDay } from "@/shared/dates/dates";
import { nextStep, type HomeTask, type HomeReview } from "../model/next-step";
import type { StudentHomeLesson } from "../model/student-home";
import { learnText } from "./learn/learn.ru";
import { StudentLessons } from "./student-main/student-lessons";
import styles from "./student-main/student-main.module.css";

type Props = {
  firstName: string;
  today: string;
  lessons: StudentHomeLesson[];
  tasks: HomeTask[];
  review?: HomeReview;
  scheduleHref?: string;
  lessonsStatus?: ReactNode;
  assignmentsStatus?: ReactNode;
  children?: ReactNode;
};

function Focus({
  badge,
  heading,
  info,
  href,
  action,
  join = false,
  progress,
}: {
  badge: ReactNode;
  heading: string;
  info: string;
  href: string;
  action: string;
  join?: boolean;
  progress?: HomeTask["progress"];
}) {
  const label = (
    <>
      {action}
      {join ? <Video size={18} aria-hidden /> : <ArrowRight size={18} aria-hidden />}
    </>
  );
  return (
    <section className={styles.focus} aria-label="Следующий шаг">
      <div className={styles.copy}>
        <span className={styles.pill}>{badge}</span>
        <h2>{heading}</h2>
        <p>{info}</p>
      </div>
      <div className={styles.art}>
        <StudentFennec />
      </div>
      <div className={styles.actions}>
        {join ? (
          <a className={styles.primary} href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ) : (
          <CabinetLink className={styles.primary} href={href}>
            {label}
          </CabinetLink>
        )}
        {progress?.started && progress.total > 0 && (
          <div className={styles.track}>
            Решено {progress.answered} из {progress.total}
            <div className={styles.meter} aria-hidden>
              {progress.total > 1 && progress.total <= 12 ? (
                Array.from({ length: progress.total }, (_, i) => (
                  <span key={i} className={i < progress.answered ? styles.done : undefined} />
                ))
              ) : (
                <span
                  className={styles.done}
                  style={{ width: `${(100 * progress.answered) / progress.total}%` }}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Action({
  step,
  tasks,
  scheduleHref,
  unavailable,
}: {
  step: ReturnType<typeof nextStep>;
  tasks: HomeTask[];
  scheduleHref?: string;
  unavailable: boolean;
}) {
  switch (step.kind) {
    case "lesson": {
      const { lesson: l } = step;
      const n = l.minutes ?? 0;
      return (
        <Focus
          badge={
            <>
              <Video size={16} aria-hidden />
              {n <= 0
                ? "Урок уже идёт"
                : `Через ${n} ${n === 1 ? "минуту" : n === 5 ? "минут" : "минуты"}`}
            </>
          }
          heading={l.subject}
          info={`${l.start}–${l.end}, ${l.teacher}`}
          href={l.meetingUrl!}
          action="Войти на урок"
          join
        />
      );
    }
    case "task": {
      const t = step.task;
      return (
        <Focus
          badge={
            <>
              <PenLine size={16} aria-hidden />
              {t.subject}
            </>
          }
          heading={t.title}
          info={t.description}
          href={t.href}
          action={t.progress?.started ? "Продолжить" : t.progress ? "Начать" : "Открыть работу"}
          progress={t.progress}
        />
      );
    }
    case "review": {
      const { score, title, href } = step.review;
      return (
        <Focus
          badge={
            <>
              <CheckCheck size={16} aria-hidden />
              Есть результат
            </>
          }
          heading={title}
          info={`${score.points} из ${score.maximum_points} баллов`}
          href={href}
          action={score.points < score.maximum_points ? "Разобрать ошибки" : "Открыть результат"}
        />
      );
    }
    default: {
      const material = tasks.find((t) => t.status === "material");
      if (material)
        return (
          <Focus
            badge={
              <>
                <BookOpen size={16} aria-hidden />
                Материалы
              </>
            }
            heading={material.title}
            info={material.subject}
            href={material.href}
            action="Открыть работу"
          />
        );
      const waiting = tasks.some((t) => t.status === "pending");
      return (
        <Focus
          badge={
            <>
              <CalendarDays size={16} aria-hidden />
              Мой день
            </>
          }
          heading={
            unavailable ? "План на день" : waiting ? "Работы на проверке" : "Сейчас нет заданий"
          }
          info={
            waiting
              ? "Результаты появятся после проверки преподавателем."
              : "Здесь появятся задания и ссылки на ближайшие уроки."
          }
          href={scheduleHref ?? studentRoutes.tasks}
          action={scheduleHref ? "К расписанию" : "Все задания"}
        />
      );
    }
  }
}

function Review({ review }: { review: HomeReview }) {
  const { score, teacher, href, title } = review;
  return (
    <section className={styles.review} aria-label="Последняя проверка">
      <span className={styles.score}>
        {score.points}
        <small>/{score.maximum_points}</small>
      </span>
      <div>
        <h2>Проверено задание «{title}»</h2>
        <p>
          {teacher}
          {score.comment && ` — ${score.comment}`}
        </p>
      </div>
      <CabinetLink href={href} className={styles.secondary}>
        {score.points < score.maximum_points ? "Разобрать ошибки" : "Открыть результат"}
      </CabinetLink>
    </section>
  );
}

function TaskRow({ task: t }: { task: HomeTask }) {
  const math = /матем|алгебр|геометр/i.test(t.subject);
  const pending = t.status === "pending";
  const Icon = pending ? Clock3 : math ? Calculator : t.status === "material" ? BookOpen : FileText;
  return (
    <CabinetLink href={t.href} className={styles.row}>
      <span className={`${styles.tile} ${pending ? styles.amber : math ? styles.violet : ""}`}>
        <Icon size={21} aria-hidden />
      </span>
      <span>
        <b>{t.title}</b>
        <small>{t.description}</small>
      </span>
      {pending ? (
        <span className={styles.status}>На проверке</span>
      ) : (
        <ChevronRight size={17} aria-hidden />
      )}
    </CabinetLink>
  );
}

export function StudentHomeView({
  firstName,
  today,
  lessons,
  tasks,
  review,
  scheduleHref,
  lessonsStatus,
  assignmentsStatus,
  children,
}: Props) {
  const step = nextStep(lessons, tasks, review);
  const more = tasks.filter((t) => step.kind !== "task" || t !== step.task).slice(0, 2);
  const day = formatLongDay(today);
  return (
    <div className={styles.root}>
      <header className={styles.headline}>
        <h1>
          {learnText.home.greeting(firstName)} <Sun aria-hidden />
        </h1>
        {scheduleHref ? (
          <CabinetLink href={scheduleHref}>
            <CalendarDays size={17} aria-hidden />
            {day}
          </CabinetLink>
        ) : (
          <time dateTime={today}>{day}</time>
        )}
      </header>
      <Action
        step={step}
        tasks={tasks}
        scheduleHref={scheduleHref}
        unavailable={!!assignmentsStatus}
      />
      <div className={styles.pair}>
        <StudentLessons
          lessons={lessons}
          today={today}
          scheduleHref={scheduleHref}
          status={lessonsStatus}
        />
        <section aria-labelledby="student-tasks-heading">
          <header className={styles.blockTitle}>
            <h2 id="student-tasks-heading">{step.kind === "task" ? "Ещё задания" : "Задания"}</h2>
            <CabinetLink href={studentRoutes.tasks} aria-label="Все задания">
              Все <ChevronRight size={16} aria-hidden />
            </CabinetLink>
          </header>
          <div className={styles.box}>
            {assignmentsStatus ??
              (more.length ? (
                more.map((t) => <TaskRow key={t.href} task={t} />)
              ) : (
                <p className={styles.empty}>
                  {step.kind === "task" ? "Других заданий пока нет." : "Новых заданий пока нет."}
                </p>
              ))}
          </div>
        </section>
      </div>
      {review && step.kind !== "review" && <Review review={review} />}
      {review && step.kind === "review" && (
        <section className={styles.review}>
          <MessageCircle aria-hidden />
          <div>
            <h2>{review.teacher}</h2>
            <p>
              {review.score.comment ||
                "Работа проверена. Открой результат, чтобы посмотреть свои ответы."}
            </p>
          </div>
        </section>
      )}
      {children}
    </div>
  );
}
