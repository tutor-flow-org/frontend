import { teacherRoutes } from "@/config/routes";
import { CabinetLink } from "@/shared/cabinet/ui/cabinet-link";
import type { TeacherWork } from "../../../assignments/api/works";
import { learningProgress } from "./progress";

export function LearningHistory({
  works,
  date,
}: {
  works: TeacherWork[];
  date: (iso: string) => string;
}) {
  const result = learningProgress(works);
  return (
    <div className="grid min-w-0 gap-4 [overflow-wrap:anywhere]">
      <h3 className="text-lg font-bold">Прогресс по темам</h3>
      {result.count ? (
        <p>
          Проверено работ · {result.count} &nbsp; Баллы · {result.points} из {result.maximum}
        </p>
      ) : (
        <p>Здесь появятся результаты после первой публикации.</p>
      )}
      {result.topics.map((topic) => (
        <details key={topic.name} className="rounded-xl border p-3">
          <summary className="cursor-pointer">
            <strong>{topic.name}</strong> · {topic.points} из {topic.maximum}
            <span className="mt-1 block text-sm">
              {topic.misses
                ? `С потерей баллов · ${topic.misses} из ${topic.answers.length}`
                : "Без потери баллов"}{" "}
              · Работ {topic.works.size}
            </span>
            {topic.maximum > 0 && (
              <progress
                className="mt-2 h-2 w-full accent-primary"
                aria-label={topic.name}
                max={topic.maximum}
                value={topic.points}
              />
            )}
          </summary>
          {topic.answers.map((a) => (
            <CabinetLink
              key={a.workId + a.itemId + a.questionId}
              href={
                teacherRoutes.review +
                "?work=" +
                a.workId +
                "&item=" +
                a.itemId +
                "&question=" +
                a.questionId
              }
              className="mt-3 block text-sm font-bold text-primary underline"
            >
              {a.title} · Вопрос {a.number} · {a.points} из {a.maximum} → Ответ
            </CabinetLink>
          ))}
        </details>
      ))}
      <h3 className="text-lg font-bold">История работ</h3>
      {works.map((work) => (
        <article key={work.id} className="grid gap-2 rounded-xl border p-4 text-sm">
          <strong>{work.title}</strong>
          <span>
            Выдано {date(work.created_at)}
            {work.cancelled_at ? " · Отменено" : work.due_at ? " · Срок " + date(work.due_at) : ""}
          </span>
          {work.progress?.map((test) => (
            <div key={test.item_id} className="grid gap-1">
              {test.submitted_at ? (
                <CabinetLink
                  className="font-bold text-primary underline"
                  href={teacherRoutes.review + "?work=" + work.id + "&item=" + test.item_id}
                >
                  {test.title} · Сдано {date(test.submitted_at)}
                </CabinetLink>
              ) : (
                <span>{test.title} · Нет сдачи</span>
              )}
              {test.published_at ? (
                <span>
                  Опубликовано {date(test.published_at)} ·{" "}
                  {test.questions.reduce((n, q) => n + q.points, 0)} из{" "}
                  {test.questions.reduce((n, q) => n + q.maximum, 0)}
                </span>
              ) : (
                test.submitted_at && <span>На проверке</span>
              )}
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
