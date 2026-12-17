import { FormError } from "@/shared/cabinet/ui/form-error";
import { Tabs } from "../../shared/cabinet/ui/tabs";
import { useSession } from "../../shared/cabinet/session/session-context";
import { formatInstant, timezoneLabel } from "../../shared/dates/instant";
import { ClipboardCheck } from "lucide-react";
import { StatusPanel } from "../../shared/cabinet/ui/status-panel";
import { PageHead } from "../../shared/cabinet/ui/page-head";
import { useState, type FormEvent } from "react";
import { useSearch } from "../../app/router";
import { teacherRoutes } from "../../config/routes";
import { ApiError, describeError } from "../../shared/api/client";
import { keys } from "../../shared/api/query-keys";
import { useSessionCache, useSessionQuery } from "../../shared/api/query";
import { CabinetLink } from "../../shared/cabinet/ui/cabinet-link";
import { Button } from "../../shared/cabinet/ui/button";
import { studentsApi } from "../../features/students/api/students";
import {
  describeWorkError,
  worksApi,
  type TeacherWorkItem,
  type TestReviewInput,
  type WorkDetail,
} from "../../features/assignments/api/works";
import { field, section } from "../../features/assignments/ui/works/work-form";
import { WorkContent } from "../../features/assignments/ui/works/work-content";
import { RichText } from "../../features/assignments/ui/rich-text";

function ReviewForm({
  work,
  item,
  reload,
}: {
  work: WorkDetail;
  item: TeacherWorkItem;
  reload: () => Promise<{ data?: WorkDetail; isError: boolean }>;
}) {
  const cache = useSessionCache();
  const { timezone } = useSession();
  const review = item.review;
  const submission = item.submission;
  const test = item.test;
  const [scores, setScores] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(review?.manual_points ?? {}).map(([id, points]) => [id, String(points)]),
    ),
  );
  const [comment, setComment] = useState(review?.comment ?? "");
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const busy = saving !== null;
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!test || !submission) return null;
  const manual = test.items.filter(
    (question) =>
      submission.automatic_points[question.id] === undefined &&
      submission.answers[question.id] !== undefined,
  );
  const remaining = manual.filter(({ id }) => !scores[id]?.trim()).length;
  const maximum = test.items.reduce((total, question) => total + question.points, 0);
  const total =
    Object.values(submission.automatic_points).reduce((sum, score) => sum + score, 0) +
    manual.reduce((sum, { id }) => sum + Number(scores[id] || 0), 0);
  const published = review?.published;
  const questions = new Map(test.items.map((question) => [question.id, question]));

  async function save(form: HTMLFormElement, publish: boolean) {
    if (busy || conflict || !form.reportValidity()) return;
    const input: TestReviewInput = {
      revision: review?.revision ?? 0,
      manual_points: Object.fromEntries(
        manual.filter(({ id }) => scores[id]?.trim()).map(({ id }) => [id, Number(scores[id])]),
      ),
      comment: comment.trim() || null,
      publish,
    };
    setSaving(publish ? "publish" : "draft");
    setError("");
    setNotice("");
    try {
      const updated = await worksApi.saveReview(work.id, item.id, input);
      await cache.set<WorkDetail>(
        keys.work(work.id),
        (current) =>
          current && {
            ...current,
            items: current.items.map((row) =>
              row.id === item.id ? { ...row, review: updated } : row,
            ),
          },
      );
      await cache.invalidate(keys.works, keys.learner);
      setNotice(publish ? "Результат опубликован." : "Проверка сохранена.");
    } catch (reason) {
      setConflict(reason instanceof ApiError && reason.code === "work_conflict");
      setError(describeWorkError(reason));
    } finally {
      setSaving(null);
    }
  }

  return (
    <form
      className={section}
      aria-label={`Проверка теста «${test.title}»`}
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void save(event.currentTarget, false);
      }}
    >
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-4 border-0 p-0">
        <p className="m-0 text-sm text-muted-foreground">
          Сдано {formatInstant(submission.submitted_at, timezone)} ·{" "}
          {timezoneLabel(timezone, submission.submitted_at)}
          {work.due_at && Date.parse(submission.submitted_at) > Date.parse(work.due_at)
            ? " · После срока сдачи"
            : ""}
        </p>
        <WorkContent
          item={item}
          files={work.files}
          workId={work.id}
          showCopy={false}
          renderFeedback={(question, index) => {
            const spec = questions.get(question.id);
            if (!spec) return null;
            const score = submission.automatic_points[question.id];
            const hasAnswer = submission.answers[question.id] !== undefined;
            return (
              <div className="grid gap-2 text-sm">
                {spec.correct_indices.length > 0 && (
                  <p>
                    Правильный ответ:{" "}
                    {spec.correct_indices.map((key) => spec.options[key]).join(", ")}
                  </p>
                )}
                {spec.explanation && <RichText value={spec.explanation} />}
                {score !== undefined ? (
                  <p className="font-bold">
                    Автопроверка: {score} из {spec.points}
                  </p>
                ) : hasAnswer ? (
                  <label className="grid max-w-48 gap-1 font-bold">
                    Баллы за вопрос {index + 1} (до {spec.points})
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={spec.points}
                      step={1}
                      className={field}
                      value={scores[question.id] ?? ""}
                      onChange={(event) =>
                        setScores((current) => ({ ...current, [question.id]: event.target.value }))
                      }
                    />
                  </label>
                ) : (
                  <p>Пропущен · 0 из {spec.points}</p>
                )}
              </div>
            );
          }}
        />
        <label className="grid min-w-0 gap-1 text-sm font-bold">
          Комментарий ученику
          <textarea
            className={field}
            rows={3}
            maxLength={4000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>
        <div className="grid gap-1 text-sm">
          <p>
            Баллы {total} из {maximum}
            {remaining > 0 && ` · Осталось оценить: ${remaining}`}
          </p>
          <p className="text-muted-foreground">
            После публикации ученик увидит оценку, комментарий и правильные ответы.
          </p>
          {published && (
            <p>
              Ученик видит опубликованный результат {published.points} из {published.maximum_points}
              .
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={saving === "draft"} disabled={conflict}>
            Сохранить проверку
          </Button>
          <Button
            type="button"
            variant="primary"
            className="h-auto min-h-11 max-w-full whitespace-normal py-2"
            loading={saving === "publish"}
            disabled={remaining > 0 || conflict}
            onClick={(event) => {
              if (event.currentTarget.form) void save(event.currentTarget.form, true);
            }}
          >
            {published ? "Опубликовать исправление" : "Опубликовать результат"}
          </Button>
        </div>
      </fieldset>
      {notice && <p role="status">{notice}</p>}
      {error && <FormError>{error}</FormError>}
      {conflict && (
        <Button
          type="button"
          onClick={async () => {
            const refreshed = await reload();
            if (refreshed.isError || !refreshed.data) return;
            const review = refreshed.data.items.find((row) => row.id === item.id)?.review;
            setScores(
              Object.fromEntries(
                Object.entries(review?.manual_points ?? {}).map(([id, points]) => [
                  id,
                  String(points),
                ]),
              ),
            );
            setComment(review?.comment ?? "");
            setConflict(false);
            setError("");
          }}
        >
          Обновить версию проверки
        </Button>
      )}
    </form>
  );
}

function focusReview(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "nearest" });
}

export function ReviewPage() {
  const workId = new URLSearchParams(useSearch()).get("work") ?? "";
  const [pending, setPending] = useState(true);
  const [cursors, setCursors] = useState<string[]>([]);
  const afterId = cursors.at(-1) ?? null;
  const queue = useSessionQuery(keys.workReviews(pending, afterId), (signal) =>
    worksApi.reviewQueue(pending, afterId, signal),
  );
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const detail = useSessionQuery(
    keys.work(workId),
    (signal) => worksApi.detail(workId, signal),
    !!workId,
  );
  const error = queue.error ?? cards.error;
  const rows = queue.data?.items;
  const next = queue.data?.next_after;

  return (
    <section className="min-w-0">
      <PageHead title="Проверка" />
      {error && (
        <StatusPanel
          tone="error"
          title={
            queue.error ? "Не удалось загрузить сданные работы" : "Не удалось загрузить учеников"
          }
          text={describeError(error)}
          action={
            <Button
              loading={queue.isFetching || cards.isFetching}
              onClick={() => {
                if (queue.error) void queue.refetch();
                if (cards.error) void cards.refetch();
              }}
            >
              Повторить загрузку
            </Button>
          }
        />
      )}
      <div
        className={
          workId
            ? "grid items-start gap-5 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]"
            : "grid gap-5"
        }
      >
        <section className={section} aria-label="Сданные работы">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-xl font-extrabold">Сданные работы</h2>
            <Tabs
              label="Сданные работы"
              selectedId={pending ? "pending" : "all"}
              items={[
                { id: "pending", label: "К публикации" },
                { id: "all", label: "Все сданные" },
              ]}
              onSelect={(value) => {
                setPending(value === "pending");
                setCursors([]);
              }}
            />
          </div>
          {queue.isPending && <StatusPanel tone="loading" title="Загружаем сданные работы…" />}
          {!queue.error && rows?.length === 0 && (
            <StatusPanel
              icon={<ClipboardCheck />}
              title={
                cursors.length
                  ? "На этой странице больше нет работ"
                  : pending
                    ? "Нет работ к публикации"
                    : "Сданных работ пока нет"
              }
              text={
                cursors.length
                  ? "Вернитесь на предыдущую страницу."
                  : pending
                    ? "Выберите «Все сданные», чтобы посмотреть уже проверенные работы."
                    : "Когда ученик сдаст тест, здесь появятся его ответы."
              }
              action={
                !pending &&
                !cursors.length && (
                  <CabinetLink
                    className="text-sm font-bold text-primary underline"
                    href={teacherRoutes.works}
                  >
                    Перейти к назначенным работам
                  </CabinetLink>
                )
              }
            />
          )}
          {rows && rows.length > 0 && (
            <ul className="m-0 grid list-none gap-2 p-0">
              {rows.map((row) => (
                <li key={row.id}>
                  <CabinetLink
                    href={`${teacherRoutes.review}?work=${encodeURIComponent(row.id)}`}
                    aria-current={row.id === workId ? "page" : undefined}
                    className="grid min-w-0 gap-1 rounded-xl border p-3 [overflow-wrap:anywhere] hover:bg-accent aria-[current=page]:bg-accent"
                  >
                    <b>{row.title}</b>
                    <span className="text-sm">
                      {cards.data?.find((card) => card.id === row.card_id)?.name ?? "Ученик"}
                    </span>
                  </CabinetLink>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {cursors.length > 0 && (
              <Button onClick={() => setCursors(cursors.slice(0, -1))}>Назад</Button>
            )}
            {next && <Button onClick={() => setCursors([...cursors, next])}>Дальше</Button>}
          </div>
        </section>
        {workId && detail.isPending && <StatusPanel tone="loading" title="Загружаем ответы…" />}
        {workId && detail.error && (
          <StatusPanel
            tone="error"
            title="Не удалось загрузить ответы"
            text={describeError(detail.error)}
            action={
              <Button loading={detail.isFetching} onClick={() => void detail.refetch()}>
                Повторить загрузку ответов
              </Button>
            }
          />
        )}
        {workId && detail.data && (
          <section
            className="min-w-0 grid gap-3 [overflow-wrap:anywhere]"
            aria-label="Ответы и оценка"
          >
            <h2
              key={workId}
              tabIndex={-1}
              ref={focusReview}
              className="m-0 scroll-mt-24 text-xl font-bold"
            >
              {detail.data.title}
            </h2>
            <p>{cards.data?.find((card) => card.id === detail.data?.card_id)?.name}</p>
            {detail.data.items.every((item) => !item.submission) && (
              <p>Сданных тестов в этой работе пока нет.</p>
            )}
            {detail.data.items
              .filter((item) => item.submission)
              .map((item) => (
                <ReviewForm
                  key={`${workId}:${item.id}`}
                  work={detail.data!}
                  item={item}
                  reload={detail.refetch}
                />
              ))}
          </section>
        )}
      </div>
    </section>
  );
}
