import { StudentMaterials } from "@/features/learner/materials/student-materials";
import { StudyFrame } from "@/features/learner/assignments/study-frame";
import { RussianPractice } from "@/features/learner/assignments/russian-practice";
import { getStage, stageLink } from "@/features/learner/assignments/queue";
import { useZonedNow } from "../../shared/dates/use-zoned-now";
import { LearnerProfileDetails } from "../../features/identity/child-accounts/learner-profile-details";
import { useSessionQuery } from "../../shared/api/query";
import { keys } from "../../shared/api/query-keys";
import { useSearch } from "../../app/router";
import { studentRoutes } from "../../config/routes";
import { useStudentWorkspace } from "@/features/learning/model/use-student-workspace";
import { type CabinetCard } from "../../features/students/api/students";
import { type StudentWork } from "../../features/assignments/api/works";
import { addDays } from "../../shared/dates/dates";
import { zonedDayStart } from "../../shared/dates/zoned";
import { StudentHomeView } from "../../features/learning/ui/student-home-view";
import { StudentAssignmentsPage } from "./student-assignments-page";
import { Button } from "../../shared/cabinet/ui/button";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { StudentWorksPage } from "@/features/assignments/ui/works/student-works-page";
import { listOwnLessons } from "../../features/learner/learner-schedule";
import { homeLessons, homeWorks } from "@/features/learning/model/next-step";
import { StudentSchedule } from "@/features/learner/schedule/student-schedule";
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
  if (pathname === studentRoutes.materials)
    return <StudentWorkspace section="materials" displayName={displayName} timezone={timezone} />;
  if (pathname === studentRoutes.schedule)
    return <StudentWorkspace section="schedule" displayName={displayName} timezone={timezone} />;
  const params = new URLSearchParams(search);
  const practice = Number(params.get("practice"));
  if (pathname === studentRoutes.tasks && [4, 5, 17].includes(practice))
    return (
      <StudyFrame name={displayName} href={studentRoutes.tasks} label="К заданиям">
        <RussianPractice key={practice} initial={practice} />
      </StudyFrame>
    );
  const card = params.get("card"),
    work = params.get("work"),
    view = params.get("view");
  const back = (
    <CabinetLink className="text-sm font-bold text-primary" href={studentRoutes.home}>
      На главную
    </CabinetLink>
  );
  if (pathname === studentRoutes.home) {
    if (view === "profile")
      return (
        <>
          {back}
          <LearnerProfileDetails expanded />
        </>
      );
    if (view === "connections")
      return (
        <>
          {back}
          <MyCardsPage cabinetRole="student" timezone={timezone} />
        </>
      );
    if (view === "work" && card && work) {
      const schedule = params.get("from") === "schedule";
      const tasks = params.get("from") === "tasks";
      const href = schedule
        ? studentRoutes.schedule +
          "?" +
          new URLSearchParams({ card, lesson: params.get("lesson") ?? "" })
        : tasks
          ? stageLink(getStage(params.get("status")))
          : studentRoutes.home;
      return (
        <StudyFrame
          name={displayName}
          href={href}
          label={schedule ? "К расписанию" : tasks ? "К заданиям" : "На главную"}
        >
          <StudentWorksPage
            cardId={card}
            initialWorkId={work}
            focusedItem={params.get("item") ?? ""}
            timezone={timezone}
          />
        </StudyFrame>
      );
    }
  }
  if (card) return <MyCardsPage cabinetRole="student" timezone={timezone} />;
  if (pathname !== studentRoutes.home && pathname !== studentRoutes.tasks)
    return <LearnerSectionPage pathname={pathname} />;
  return (
    <StudentWorkspace
      section={pathname === studentRoutes.tasks ? "tasks" : "home"}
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
  section,
  displayName,
  timezone,
}: {
  section: "schedule" | "tasks" | "home" | "materials";
  displayName: string;
  timezone: string;
}) {
  const { cardsQuery, worksQuery } = useStudentWorkspace();
  if (cardsQuery.isError)
    return (
      <LoadFailure
        title="Не удалось загрузить подключения"
        retry={() => void cardsQuery.refetch()}
      />
    );
  if (!cardsQuery.data) return <StatusPanel tone="loading" title="Загружаем кабинет…" />;
  const worksStatus = worksQuery.isError ? (
    <LoadFailure
      title={
        section === "materials" ? "Не удалось загрузить материалы" : "Не удалось загрузить задания"
      }
      retry={() => void worksQuery.refetch()}
    />
  ) : !worksQuery.data ? (
    <StatusPanel
      tone="loading"
      title={section === "materials" ? "Загружаем материалы…" : "Загружаем задания…"}
    />
  ) : null;
  const all = worksQuery.isError ? [] : (worksQuery.data ?? []);
  if (section === "materials")
    return (
      worksStatus ?? <StudentMaterials works={all} cards={cardsQuery.data} timezone={timezone} />
    );
  const tasks = all.filter((work) => !work.library_only);
  if (section === "schedule")
    return (
      <StudentSchedule
        cards={cardsQuery.data}
        timezone={timezone}
        works={all}
        worksStatus={worksStatus}
      />
    );
  if (section === "tasks")
    return (
      worksStatus ?? (
        <StudentAssignmentsPage timezone={timezone} cards={cardsQuery.data} works={tasks} />
      )
    );
  return (
    <StudentHome
      cards={cardsQuery.data}
      displayName={displayName}
      timezone={timezone}
      worksStatus={worksStatus}
      works={tasks}
    />
  );
}

function StudentHome({
  cards,
  displayName,
  timezone,
  worksStatus,
  works,
}: {
  cards: CabinetCard[];
  displayName: string;
  timezone: string;
  worksStatus: import("react").ReactNode;
  works: StudentWork[];
}) {
  const { today, instant: nowMs } = useZonedNow(timezone);
  const cardIds = cards.filter((card) => !card.archived).map((card) => card.id);
  const from = zonedDayStart(addDays(today, -1), timezone);
  const to = zonedDayStart(addDays(today, 8), timezone);
  const lessonsQuery = useSessionQuery(keys.ownLessons("student", cardIds, from, to), (signal) =>
    listOwnLessons("student", cardIds, from, to, signal),
  );
  const upcoming = homeLessons(
    lessonsQuery.isError ? [] : (lessonsQuery.data ?? []),
    cards,
    timezone,
    nowMs,
  );
  const { tasks, review } = homeWorks(works, cards, timezone, nowMs, lessonsQuery.data);
  return (
    <StudentHomeView
      firstName={displayName.trim().split(" ")[0] || "ученик"}
      today={today}
      lessons={upcoming}
      tasks={tasks}
      review={review}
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
    </StudentHomeView>
  );
}
