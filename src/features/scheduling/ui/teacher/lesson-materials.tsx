import { lazy, Suspense } from "react";
import { Paperclip } from "lucide-react";
import { worksApi } from "../../../assignments/api/works";
import { keys } from "@/shared/api/query-keys";
import { useSessionQuery } from "@/shared/api/query";
import { describeError } from "@/shared/api/client";
import { CabinetDetails } from "@/shared/cabinet/cabinet-details";
import { Button } from "@/shared/cabinet/ui/button";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import { workContextHref } from "@/features/assignments/ui/works/work-context";
import { teacherRoutes } from "@/config/routes";
import type { LiveLesson } from "../../api/lessons";

const WorkContent = lazy(() =>
  import("../../../assignments/ui/works/work-content").then(({ WorkContent }) => ({
    default: WorkContent,
  })),
);

function MaterialItems({ id }: { id: string }) {
  const query = useSessionQuery(keys.work(id), (signal) => worksApi.detail(id, signal));
  if (query.error)
    return (
      <div role="alert">
        {describeError(query.error)} <Button onClick={() => void query.refetch()}>Повторить</Button>
      </div>
    );
  if (!query.data) return <p role="status">Загружаем задание…</p>;
  const { items, files } = query.data;
  return (
    <Suspense fallback={<p role="status">Загружаем материалы…</p>}>
      {items.map((item) => (
        <WorkContent key={item.id} workId={id} files={files} item={item} showCopy={false} />
      ))}
    </Suspense>
  );
}

function AssignedMaterials({ lesson }: { lesson: LiveLesson }) {
  const filter = { lesson_id: lesson.id };
  const query = useSessionQuery(keys.workList(filter), (signal) => worksApi.list(filter, signal));
  if (query.error)
    return (
      <div role="alert">
        {describeError(query.error)} <Button onClick={() => void query.refetch()}>Повторить</Button>
      </div>
    );
  if (!query.data) return <p role="status">Загружаем материалы…</p>;
  return (
    <>
      {!query.data.length && (
        <p>
          К этому уроку ещё нет заданий. Материалы можно прикрепить при назначении работы
          участникам.
        </p>
      )}
      {query.data.map((work) => {
        const student = lesson.participants?.find((p) => p.card_id === work.card_id);
        return (
          <CabinetDetails
            key={work.id}
            title={[work.title || "Работа", student?.name, work.cancelled_at && "Отменена"]
              .filter(Boolean)
              .join(", ")}
          >
            <MaterialItems id={work.id} />
          </CabinetDetails>
        );
      })}
      <CabinetLink
        href={workContextHref({ lessonId: lesson.id })}
        className="block font-bold text-primary"
      >
        Прикрепить материалы к уроку
      </CabinetLink>
      <CabinetLink href={teacherRoutes.tasksBank} className="font-bold text-primary">
        Открыть банк заданий
      </CabinetLink>
    </>
  );
}

export function LessonMaterials({ lesson }: { lesson: LiveLesson }) {
  return (
    <CabinetDetails
      title={
        <>
          <Paperclip size={18} aria-hidden="true" />
          Материалы
        </>
      }
    >
      <AssignedMaterials lesson={lesson} />
    </CabinetDetails>
  );
}
