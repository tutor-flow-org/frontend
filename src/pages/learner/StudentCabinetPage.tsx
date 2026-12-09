import { useEffect, useState } from "react";
import { useSearch } from "../../app/router";
import { studentRoutes } from "../../config/routes";
import {
  studentsApi,
  type CabinetCard,
  type CabinetRole,
} from "../../features/students/api/students";
import { worksApi, type StudentWork } from "../../features/workshop/api/works";
import type { OwnLesson } from "../../features/schedule/api/participantSchedule";
import { addDays } from "../../shared/cabinet/model/dates";
import { nowIn, zonedParts, zonedToUtc } from "../../shared/cabinet/model/zoned";
import { StudentHomeView } from "../../features/learning/ui/StudentHomeView";
import { StudentAssignmentsPage } from "./StudentAssignmentsPage";
import { Button } from "../../shared/cabinet/ui/Button";
import { StatusPanel } from "../../shared/cabinet/ui/StatusPanel";
import { CabinetDetails } from "../../shared/cabinet/CabinetDetails";
import { listOwnLessons } from "../../features/learner/LearnerSchedule";
import { MyCardsPage } from "./MyCardsPage";
import { LearnerSectionPage } from "./LearnerSectionPage";

type Data = { cards: CabinetCard[]; lessons: OwnLesson[]; works: StudentWork[] };
type State = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; data: Data };

export function StudentCabinetPage({
  pathname,
  role,
  displayName,
  timezone,
}: {
  pathname: string;
  role: CabinetRole;
  displayName: string;
  timezone: string;
}) {
  const [nowMs] = useState(() => Date.now());
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const search = useSearch();
  const { today } = nowIn(timezone);
  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ kind: "loading" });
    void (async () => {
      const cards = await studentsApi.myCards(role);
      const [lessons, works] = await Promise.all([
        listOwnLessons(
          role,
          cards.map((card) => card.id),
          zonedToUtc(today, "00:00", timezone),
          zonedToUtc(addDays(today, 8), "00:00", timezone),
        ),
        role === "student"
          ? Promise.all(cards.map((card) => worksApi.studentList(card.id))).then((pages) =>
              pages.flat(),
            )
          : Promise.resolve([]),
      ]);
      if (active) setState({ kind: "ready", data: { cards, lessons, works } });
    })().catch(() => {
      if (active) setState({ kind: "failed" });
    });
    return () => {
      active = false;
    };
  }, [role, timezone, today, attempt]);

  if (state.kind === "loading") return <StatusPanel tone="loading" title="Загружаем кабинет…" />;
  if (state.kind === "failed")
    return (
      <StatusPanel
        tone="error"
        title="Не удалось загрузить страницу"
        action={<Button onClick={() => setAttempt((value) => value + 1)}>Повторить</Button>}
      />
    );
  const { cards, lessons, works } = state.data;
  if (new URLSearchParams(search).has("card"))
    return <MyCardsPage cabinetRole={role} timezone={timezone} />;
  if (pathname === studentRoutes.tasks)
    return <StudentAssignmentsPage cards={cards} works={works} />;
  if (pathname !== studentRoutes.home && role === "student")
    return <LearnerSectionPage pathname={pathname} />;
  const nextWork = works
    .filter((work) => work.content_visible && !work.cancelled_at)
    .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999"))[0];
  const upcoming = lessons
    .filter(
      (lesson) =>
        !lesson.cancelled &&
        !lesson.participation_cancelled &&
        Date.parse(lesson.starts_at) >= nowMs,
    )
    .map((lesson) => {
      const start = zonedParts(lesson.starts_at, timezone);
      return {
        id: `${lesson.card_id}:${lesson.id}`,
        studentId: lesson.card_id,
        date: start.date,
        start: start.time,
        subject: lesson.subject || lesson.title || "Занятие",
        teacher: cards.find((card) => card.id === lesson.card_id)?.teacherName ?? "Преподаватель",
        kind: lesson.subject?.toLowerCase().includes("матем")
          ? ("math" as const)
          : ("russian" as const),
      };
    });
  return (
    <StudentHomeView
      firstName={displayName.split(" ")[0] || "ученик"}
      heading={role === "parent" ? "Кабинет родителя" : undefined}
      progress={null}
      goalText="Цель уточняется с преподавателем"
      progressUnavailable
      trainable={new Set()}
      today={today}
      lessons={upcoming}
      current={
        nextWork
          ? {
              title: nextWork.title,
              due: nextWork.due_at ? zonedParts(nextWork.due_at, timezone).date : null,
              onReview: false,
            }
          : null
      }
    >
      {cards.length === 0 && (
        <StatusPanel
          title="Карточек пока нет"
          text="Примите приглашение преподавателя, чтобы здесь появились занятия и задания."
        />
      )}
      <CabinetDetails title="Подробнее: расписание и подключения">
        <MyCardsPage cabinetRole={role} timezone={timezone} />
      </CabinetDetails>
    </StudentHomeView>
  );
}
