import { agentError, studyApi, type Suggestion } from "@/features/assignments/api/study";
import { agentLabel } from "@/features/assignments/ui/agent-label";
import { SubmittedPages } from "@/features/assignments/ui/works/paper";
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
  const [comments, setComments] = useState<Record<string, string>>(review?.comments ?? {});
  const [topics, setTopics] = useState<Record<string, string>>(review?.topics ?? {});
  const [asking, setAsking] = useState(false);
  const [proposals, setProposals] = useState<Suggestion[]>([]);
  const busy = saving !== null || asking;
  const search = new URLSearchParams(useSearch());
  const questionId = search.get("item") === item.id ? search.get("question") : null;
  async function suggest() {
    setAsking(true);
    setError("");
    setNotice("");
    try {
      const next = await studyApi.suggestions(work.id, item.id);
      setProposals(next);
      if (!next.length) setNotice("Нет ответов для проверки агентом.");
    } catch (e) {
      setError(agentError(e));
    } finally {
      setAsking(false);
    }
  }
  function accept(rows: Suggestion[]) {
    for (const row of rows) {
      const id = row.question_id;
      setScores((old) => ({ ...old, [id]: String(row.points) }));
      setTopics((old) => ({ ...old, [id]: row.topic }));
      setComments((old) => ({ ...old, [id]: row.comment }));
    }
    setProposals((old) => old.filter((row) => !rows.includes(row)));
  }
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!test || !submission) return null;
  const manual = test.items.filter(
    (question) =>
      submission.automatic_points[question.id] === undefined &&
      (item.paper || submission.answers[question.id] !== undefined),
  );
  const remaining = manual.filter(({ id }) => !scores[id]?.trim()).length;
  const maximum = test.items.reduce((total, question) => total + question.points, 0);
  const total = test.items.reduce(
    (sum, { id }) => sum + Number(scores[id] || submission.automatic_points[id] || 0),
    0,
  );
  const published = review?.published;
  const questions = new Map(test.items.map((question) => [question.id, question]));

  async function save(form: HTMLFormElement, publish: boolean) {
    if (!test || busy || conflict || !form.reportValidity()) return;
    const input: TestReviewInput = {
      revision: review?.revision ?? 0,
      comments,
      topics,
      manual_points: Object.fromEntries(
        test.items.filter(({ id }) => scores[id]?.trim()).map(({ id }) => [id, Number(scores[id])]),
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
        {item.paper && <SubmittedPages workId={work.id} itemId={item.id} />}
        {manual.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" loading={asking} onClick={() => void suggest()}>
              {agentLabel} · Предложить оценку
            </Button>
            {proposals.length > 0 && (
              <Button type="button" onClick={() => accept(proposals)}>
                Принять все предложения
              </Button>
            )}
          </div>
        )}

        <WorkContent
          item={item}
          files={work.files}
          workId={work.id}
          showCopy={false}
          renderFeedback={(question, index) => {
            const spec = questions.get(question.id);
            if (!spec) return null;
            const score = submission.automatic_points[question.id];
            const proposal = proposals.find((row) => row.question_id === spec.id);
            const missing = !item.paper && submission.answers[spec.id] === undefined;
            return (
              <div
                className="grid scroll-mt-40 gap-2 text-sm"
                ref={questionId === spec.id ? focusAnswer : undefined}
              >
                {spec.answer_key && <p>Ключ · {spec.answer_key}</p>}
                {spec.criteria && <p>Критерии · {spec.criteria}</p>}
                {spec.correct_indices.length > 0 && (
                  <p>
                    Правильный ответ:{" "}
                    {spec.correct_indices.map((key) => spec.options[key]).join(", ")}
                  </p>
                )}
                {spec.explanation && <RichText value={spec.explanation} />}
                {score !== undefined && (
                  <p className="font-bold">
                    По ключу · {score} из {spec.points}
                    {score < spec.points ? " · Ответ не совпадает с ключом" : ""}
                  </p>
                )}
                {proposal && (
                  <div className="grid gap-2 rounded-xl bg-accent p-3">
                    <strong>
                      {agentLabel} · {proposal.points} из {spec.points}
                      {proposal.uncertain ? " · Проверить вручную" : ""}
                    </strong>
                    <p>
                      {proposal.topic} · {proposal.comment}
                    </p>
                    <Button type="button" onClick={() => accept([proposal])}>
                      Принять предложение
                    </Button>
                  </div>
                )}
                <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                  <label className="grid gap-1 font-bold">
                    Тема
                    <input
                      className={field}
                      maxLength={120}
                      value={topics[spec.id] ?? spec.topic ?? ""}
                      onChange={(e) => setTopics({ ...topics, [spec.id]: e.target.value })}
                    />
                  </label>
                  <label className="grid max-w-48 gap-1 font-bold">
                    Баллы за вопрос {index + 1} (до {spec.points})
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={spec.points}
                      step={1}
                      className={field}
                      value={scores[question.id] ?? score ?? (missing ? 0 : "")}
                      onChange={(event) =>
                        setScores((current) => ({ ...current, [question.id]: event.target.value }))
                      }
                    />
                  </label>
                </div>
                <label className="grid gap-1 font-bold">
                  Ошибка или пояснение ученику
                  <textarea
                    rows={2}
                    className={field}
                    maxLength={4000}
                    value={comments[spec.id] ?? ""}
                    onChange={(e) => setComments({ ...comments, [spec.id]: e.target.value })}
                  />
                </label>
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
            setComments(review?.comments ?? {});
            setTopics(review?.topics ?? {});
            setProposals([]);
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

function focusAnswer(node: HTMLDivElement | null) {
  node?.scrollIntoView({ block: "center" });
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
