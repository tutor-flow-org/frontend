import { useZonedNow } from "../../shared/dates/use-zoned-now";
import { LearnerProfileDetails } from "../../features/identity/child-accounts/learner-profile-details";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { useSearch } from "../../app/router";
import { studentRoutes } from "../../config/routes";
import { studentsApi, type CabinetCard } from "../../features/students/api/students";
import { worksApi } from "../../features/assignments/api/works";
import { addDays } from "../../shared/dates/dates";
import { zonedParts, zonedDayStart } from "../../shared/dates/zoned";
import { StudentHomeView } from "../../features/learning/ui/student-home-view";
import { StudentAssignmentsPage } from "./student-assignments-page";
import { Button } from "../../shared/cabinet/ui/button";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { CabinetDetails } from "../../shared/cabinet/cabinet-details";
import { listOwnLessons } from "../../features/learner/learner-schedule";
import { lessonJoinUrl } from "../../features/scheduling/model/meeting-url";
import { MyCardsPage } from "./my-cards-page";
import { LearnerSectionPage } from "./learner-section-page";

export function StudentCabinetPage({
  pathname,
  displayName,
  timezone,
}: {
  pathname: string;
  displayName: string;
  timezone: string;
}) {
  const search = useSearch();
  if (pathname === studentRoutes.schedule)
    return <MyCardsPage cabinetRole="student" timezone={timezone} scheduleOnly />;
  if (new URLSearchParams(search).has("card"))
    return <MyCardsPage cabinetRole="student" timezone={timezone} />;
  if (pathname !== studentRoutes.home && pathname !== studentRoutes.tasks)
    return <LearnerSectionPage pathname={pathname} />;
  return (
    <StudentWorkspace
      assignments={pathname === studentRoutes.tasks}
      displayName={displayName}
      timezone={timezone}
    />
  );
}

function LoadFailure({ title, retry }: { title: string; retry: () => void }) {
  return (
    <StatusPanel tone="error" title={title} action={<Button onClick={retry}>Повторить</Button>} />
  );
}

function StudentWorkspace({
  assignments,
  displayName,
  timezone,
}: {
  assignments: boolean;
  displayName: string;
  timezone: string;
}) {
  const cardsQuery = useSessionQuery(keys.learnerCards("student"), (signal) =>
    studentsApi.myCards("student", signal),
  );
  const cardIds = (cardsQuery.data ?? []).map((card) => card.id);
  const worksQuery = useSessionQuery(
    keys.learnerWorks("student", cardIds),
    (signal) =>
      Promise.all(cardIds.map((id) => worksApi.studentList(id, signal))).then((pages) =>
        pages.flat(),
      ),
    !!cardsQuery.data,
  );
  if (cardsQuery.isError)
    return (
      <LoadFailure
        title="Не удалось загрузить подключения"
        retry={() => void cardsQuery.refetch()}
      />
    );
  if (!cardsQuery.data) return <StatusPanel tone="loading" title="Загружаем кабинет…" />;
  const worksStatus = worksQuery.isError ? (
    <LoadFailure title="Не удалось загрузить задания" retry={() => void worksQuery.refetch()} />
  ) : !worksQuery.data ? (
    <StatusPanel tone="loading" title="Загружаем задания…" />
  ) : null;
  if (assignments)
    return (
      worksStatus ?? (
        <StudentAssignmentsPage cards={cardsQuery.data} works={worksQuery.data ?? []} />
      )
    );
  const nextWork = (worksQuery.data ?? [])
    .filter(
      (work) =>
        work.content_visible &&
        !work.cancelled_at &&
        (work.tests_submitted ?? 0) <= (work.tests_published ?? 0) &&
        !work.tests_published,
    )
    .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999"))[0];
  return (
    <StudentHome
      cards={cardsQuery.data}
      displayName={displayName}
      timezone={timezone}
      worksStatus={worksStatus}
      current={
        nextWork
          ? {
              title: nextWork.title,
              due: nextWork.due_at ? zonedParts(nextWork.due_at, timezone).date : null,
              onReview: false,
              href: `${studentRoutes.home}?${new URLSearchParams({ card: nextWork.card_id, work: nextWork.id })}`,
            }
          : null
      }
    />
  );
}

function StudentHome({
  cards,
  displayName,
  timezone,
  worksStatus,
  current,
}: {
  cards: CabinetCard[];
  displayName: string;
  timezone: string;
  worksStatus: import("react").ReactNode;
  current: import("../../features/learning/ui/student-home-view").StudentHomeViewProps["current"];
}) {
  const { today, instant: nowMs } = useZonedNow(timezone);
  const cardIds = cards.filter((card) => !card.archived).map((card) => card.id);
  const from = zonedDayStart(today, timezone);
  const to = zonedDayStart(addDays(today, 8), timezone);
  const lessonsQuery = useSessionQuery(keys.ownLessons("student", cardIds, from, to), (signal) =>
    listOwnLessons("student", cardIds, from, to, signal),
  );
  const upcoming = (lessonsQuery.data ?? [])
    .filter(
      (lesson) =>
        !lesson.cancelled &&
        !lesson.participation_cancelled &&
        (Date.parse(lesson.starts_at) >= nowMs || lessonJoinUrl(lesson, nowMs)),
    )
    .map((lesson) => {
      const start = zonedParts(lesson.starts_at, timezone);
      return {
        id: `${lesson.card_id}:${lesson.id}`,
        studentId: lesson.card_id,
        date: start.date,
        start: start.time,
        subject: lesson.subject || lesson.title || "Занятие",
        meetingUrl: lessonJoinUrl(lesson, nowMs),
        href: `${studentRoutes.schedule}?${new URLSearchParams({ card: lesson.card_id, lesson: lesson.id })}`,
        teacher: cards.find((card) => card.id === lesson.card_id)?.teacherName ?? "Преподаватель",
        kind: lesson.subject?.toLowerCase().includes("матем")
          ? ("math" as const)
          : ("russian" as const),
      };
    });
  return (
    <StudentHomeView
      firstName={displayName.split(" ")[0] || "ученик"}
      progress={null}
      goalText="Цель уточняется с преподавателем"
      progressUnavailable
      trainable={new Set()}
      today={today}
      lessons={upcoming}
      current={current}
      scheduleHref={studentRoutes.schedule}
      assignmentsStatus={worksStatus}
      lessonsStatus={
        lessonsQuery.isError ? (
          <LoadFailure
            title="Не удалось загрузить занятия"
            retry={() => void lessonsQuery.refetch()}
          />
        ) : !lessonsQuery.data ? (
          <StatusPanel tone="loading" title="Загружаем занятия…" />
        ) : null
      }
    >
      {cards.length === 0 && (
        <StatusPanel
          title="Карточек пока нет"
          text="Примите приглашение преподавателя, чтобы здесь появились занятия и задания."
        />
      )}
      <LearnerProfileDetails />
      <CabinetDetails title="Подключения к преподавателям">
        <MyCardsPage cabinetRole="student" timezone={timezone} />
      </CabinetDetails>
    </StudentHomeView>
  );
}
