import { LearnerProfileDetails } from "../../features/identity/child-accounts/learner-profile-details";
import { useState } from "react";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { useSearch } from "../../app/router";
import { studentRoutes } from "../../config/routes";
import { studentsApi, type CabinetRole } from "../../features/students/api/students";
import { worksApi } from "../../features/assignments/api/works";
import { addDays } from "../../shared/dates/dates";
import { nowIn, zonedParts, zonedDayStart } from "../../shared/dates/zoned";
import { StudentHomeView } from "../../features/learning/ui/student-home-view";
import { StudentAssignmentsPage } from "./student-assignments-page";
import { Button } from "../../shared/cabinet/ui/button";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { listOwnLessons } from "../../features/learner/learner-schedule";
import { MyCardsPage } from "./my-cards-page";
import { LearnerSectionPage } from "./learner-section-page";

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
  const search = useSearch();
  const { today } = nowIn(timezone);
  const cardsQuery = useSessionQuery(keys.learnerCards(role), (signal) =>
    studentsApi.myCards(role, signal),
  );
  const cardIds = (cardsQuery.data ?? []).map((card) => card.id);
  const from = zonedDayStart(today, timezone);
  const to = zonedDayStart(addDays(today, 8), timezone);
  const lessonsQuery = useSessionQuery(
    keys.ownLessons(role, cardIds, from, to),
    (signal) => listOwnLessons(role, cardIds, from, to, signal),
    !!cardsQuery.data,
  );
  const worksQuery = useSessionQuery(
    keys.learnerWorks(role, cardIds),
    (signal) =>
      role === "student"
        ? Promise.all(cardIds.map((id) => worksApi.studentList(id, signal))).then((pages) =>
            pages.flat(),
          )
        : Promise.resolve([]),
    !!cardsQuery.data,
  );

  if (cardsQuery.isError || lessonsQuery.isError || worksQuery.isError)
    return (
      <StatusPanel
        tone="error"
        title="Не удалось загрузить страницу"
        action={
          <Button
            onClick={() => {
              void cardsQuery.refetch();
              if (cardsQuery.data) {
                void lessonsQuery.refetch();
                void worksQuery.refetch();
              }
            }}
          >
            Повторить
          </Button>
        }
      />
    );
  if (!cardsQuery.data || !lessonsQuery.data || !worksQuery.data)
    return <StatusPanel tone="loading" title="Загружаем кабинет…" />;
  const { data: cards } = cardsQuery;
  const { data: lessons } = lessonsQuery;
  const { data: works } = worksQuery;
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
      <LearnerProfileDetails />
      <CabinetDetails title="Подробнее: расписание и подключения">
        <MyCardsPage cabinetRole={role} timezone={timezone} />
      </CabinetDetails>
    </StudentHomeView>
  );
}
