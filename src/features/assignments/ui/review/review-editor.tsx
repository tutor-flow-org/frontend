import { useState, useRef } from "react";
import {
  ArrowRight,
  CheckCheck,
  Eye,
  Send,
  Pencil,
  CloudCheck,
  KeyRound,
  LockKeyhole,
} from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import { FormError } from "@/shared/cabinet/ui/form-error";
import { inputClass, labelClass } from "@/shared/cabinet/ui/field-styles";
import { useSession } from "@/shared/cabinet/session/session-context";
import { formatInstant, timezoneLabel } from "@/shared/dates/instant";
import { navigate } from "@/app/router";
import { teacherRoutes } from "@/config/routes";
import type { WorkDetail } from "../../api/works";
import { RichText } from "../rich-text";
import { WorkContent } from "../works/work-content";
import { SubmittedPages } from "../works/paper";
import { Avatar } from "./queue";
import { QuickComments } from "./quick-comments";
import { Suggestions } from "./suggestions";
import { firstIndex, marks, nextIndex, totals, link, type Entry, type Submitted } from "./model";
import { useReview } from "./use-review";
import styles from "./review.module.css";

type Props = {
  work: WorkDetail;
  item: Submitted;
  name: string;
  owner?: string;
  target: string | null;
  reload: () => Promise<Submitted | undefined>;
  next?: Entry;
};
type View = "answers" | "summary" | "sent";
export function ReviewEditor({ work, item, name, owner, target, reload, next }: Props) {
  const { timezone } = useSession();
  const {
    draft,
    change,
    save,
    saving,
    error,
    dirty,
    conflict,
    blocker,
    reload: restore,
  } = useReview(work.id, item);
  const rows = marks(item, draft);
  const sum = totals(rows);
  const [index, select] = useState(() => firstIndex(rows, target));
  const [view, setView] = useState<View>(() => (target || sum.remaining ? "answers" : "summary"));
  const [editing, edit] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const published = item.review?.published;
  const locked = !!published && !item.review?.has_unpublished_changes && !editing;
  const current = rows[index];
  if (!current)
    return <FormError>В выданном тесте нет этого вопроса. Вернитесь к списку работ.</FormError>;
  const { spec, auto, manual, score, skipped } = current;
  const id = spec.id;
  const nextAnswer = nextIndex(rows, index);
  const value = draft.notes[id] ?? "";
  const time = item.submission.submitted_at;
  const late = work.due_at && Date.parse(work.due_at) < Date.parse(time);
  const key = spec.correct_indices.length
    ? spec.correct_indices.map((i) => spec.options[i]).join(", ")
    : spec.answer_type === "short"
      ? spec.answer_key?.split(/\r?\n/).filter(Boolean).join(" или ")
      : spec.answer_key;
  const manualOnly = new Map(
    rows.flatMap(({ spec, auto }, i) =>
      auto === undefined ? [[spec.id, { max: spec.points, number: i + 1 }] as const] : [],
    ),
  );
  function show(mode: View, i = index) {
    select(i);
    setView(mode);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }
  function grade(n: number | undefined) {
    const points = { ...draft.points };
    if (n === undefined) delete points[id];
    else points[id] = n;
    change({ points });
  }
  function note(text: string) {
    change({ notes: { ...draft.notes, [id]: text } });
  }
  const result = (
    <strong className={styles.points}>
      {sum.earned} <small>из {sum.max}</small>
    </strong>
  );
  const editAction = (
    <Button
      icon={Pencil}
      onClick={() => {
        edit(true);
        show("answers");
      }}
    >
      Исправить оценку
    </Button>
  );
  const notice = locked
    ? "Опубликовано"
    : sum.remaining
      ? "Осталось " + sum.remaining + " из " + rows.length
      : "К публикации";
  const state = (
    <small role="status">
      {saving === "publish" ? (
        "Публикуем…"
      ) : error ? (
        "Не сохранено"
      ) : saving ? (
        "Сохраняем…"
      ) : dirty ? (
        "Есть изменения"
      ) : item.review ? (
        <span className={styles.sync}>
          <CloudCheck size={16} />
          Сохранено
        </span>
      ) : (
        ""
      )}
    </small>
  );
  return (
    <section className={styles.root} aria-label="Ответы и оценка">
      <div className={styles.between}>
        <div className={styles.person}>
          <Avatar name={name} />
          <div>
            <h1 ref={heading} tabIndex={-1}>
              {name}
            </h1>
            <p>
              {work.title}
              {work.title !== item.test.title ? " · " + item.test.title : ""}
            </p>
          </div>
        </div>
        <span className={styles.pill} data-tone={sum.remaining ? "wait" : "ok"}>
          {view === "sent" ? "Опубликовано" : notice}
        </span>
      </div>
      <p className={styles.meta}>
        Сдано {formatInstant(time, timezone)} · {timezoneLabel(timezone, time)}
        {late ? " · После срока сдачи" : ""}
      </p>
      {error && (
        <div className={styles.warn}>
          <FormError>{error}</FormError>
          {conflict ? (
            <Button
              onClick={async () => {
                const fresh = await reload();
                if (fresh) {
                  restore(fresh);
                  edit(false);
                  show("answers");
                }
              }}
            >
              Загрузить версию с сервера вместо моих изменений
            </Button>
          ) : dirty ? (
            <Button disabled={!!saving} onClick={() => void save(false)}>
              Повторить сохранение
            </Button>
          ) : (
            <p>Проверьте итог и повторите публикацию.</p>
          )}
        </div>
      )}
      {blocker.state === "blocked" && (
        <div className={styles.warn} role="status">
          {error ? "Изменения не сохранены." : "Перед переходом сохраняем проверку…"}
          <Button onClick={() => blocker.reset()}>Остаться</Button>
          {error && !saving && (
            <Button onClick={() => blocker.proceed()}>Уйти без сохранения</Button>
          )}
        </div>
      )}
      {view === "sent" ? (
        <div className={styles.summary} role="status">
          <CheckCheck size={30} />
          <h2>Результат опубликован</h2>
          {result}
          {next && (
            <>
              <p>
                Дальше · {next.name} · {next.title}
              </p>
              <Button
                variant="primary"
                icon={ArrowRight}
                onClick={() => navigate(link(next.work, next.item?.item_id))}
              >
                Следующая работа
              </Button>
            </>
          )}
          <Button onClick={() => navigate(teacherRoutes.review)}>К списку работ</Button>
          <Button onClick={() => show("summary")}>Посмотреть результат</Button>
        </div>
      ) : view === "summary" ? (
        <div className={styles.summary}>
          <div className={styles.between}>
            <h2>{locked ? "Опубликованный результат" : "Перед публикацией"}</h2>
            {result}
          </div>
          <div className={styles.message}>{draft.comment || "Общий комментарий не добавлен"}</div>
          {rows.map(({ spec, score }, i) => (
            <div className={styles.rule} key={spec.id}>
              <div className={styles.between}>
                <button className={styles.textButton} onClick={() => show("answers", i)}>
                  Задание {i + 1} →
                </button>
                <span
                  className={styles.pill}
                  data-tone={score === spec.points ? "ok" : score === 0 ? "bad" : "wait"}
                >
                  {score ?? "—"} из {spec.points}
                </span>
              </div>
              {draft.notes[spec.id] && (
                <p className="whitespace-pre-wrap">{draft.notes[spec.id]}</p>
              )}
            </div>
          ))}
          {!locked && (
            <p className={styles.meta}>
              {name} увидит баллы, комментарии, доступные ключи и пояснения к выданной версии.
            </p>
          )}
          <div className={styles.between}>
            <Button onClick={() => show("answers")}>К ответам</Button>
            {locked ? (
              editAction
            ) : (
              <Button
                variant="primary"
                icon={Send}
                loading={saving === "publish"}
                disabled={!!sum.remaining || !!saving || conflict}
                onClick={async () => {
                  if (await save(true)) {
                    edit(false);
                    show("sent");
                  }
                }}
              >
                {published ? "Опубликовать исправление" : "Опубликовать"}
              </Button>
            )}
          </div>
          {!locked && state}
        </div>
      ) : (
        <div className={styles.split}>
          <div className={styles.panel}>
            <div className={styles.numbers} aria-label="Вопросы теста">
              {rows.map((r, i) => (
                <button
                  type="button"
                  key={r.spec.id}
                  aria-pressed={i === index}
                  data-tone={
                    r.score === undefined ? "wait" : r.score === r.spec.points ? "ok" : "bad"
                  }
                  aria-label={`Вопрос ${i + 1}, ${r.score === undefined ? "не проверен" : r.score + " из " + r.spec.points}`}
                  onClick={() => select(i)}
                >
                  {i + 1}
                </button>
              ))}
              {nextAnswer !== null && (
                <button className={styles.textButton} onClick={() => select(nextAnswer)}>
                  К непроверенному →
                </button>
              )}
            </div>
            {item.paper && <SubmittedPages workId={work.id} itemId={item.id} />}
            <div className={styles.between}>
              <h2>Задание {index + 1}</h2>
              <span
                className={styles.pill}
                data-tone={auto !== undefined && !manual ? "ok" : "manual"}
              >
                {manual
                  ? "Вручную"
                  : skipped
                    ? "Пропущено"
                    : auto !== undefined
                      ? "Автопроверка"
                      : "Нужна оценка"}
              </span>
            </div>
            <WorkContent
              item={item}
              workId={work.id}
              files={work.files}
              activeIndex={index}
              showCopy={false}
            />
            {key ? (
              <div className={styles.key}>
                <KeyRound size={17} />
                <span>
                  {spec.answer_type === "free" ? "Образец" : "Ключ"} · {key}
                </span>
              </div>
            ) : (
              spec.answer_type === "short" &&
              !item.paper && <small>Ключ не указан. Оцените ответ вручную.</small>
            )}
            {spec.explanation && <RichText value={spec.explanation} />}
            {spec.criteria && <p className={styles.meta}>{spec.criteria}</p>}
            {auto !== undefined && (
              <p className={styles.meta}>
                {skipped ? "Ответ пропущен" : "По ключу"} · {auto} из {spec.points}
                {auto < spec.points && !skipped ? " · Ответ не совпадает с ключом" : ""}
              </p>
            )}
            <div className={styles.rule}>
              <div className={styles.between}>
                <b>Баллы</b>
                {locked ? (
                  <b>
                    {score} из {spec.points}
                  </b>
                ) : (
                  <div className={styles.numbers}>
                    {spec.points <= 5 ? (
                      Array.from({ length: spec.points + 1 }, (_, n) => (
                        <button
                          key={n}
                          aria-label={`Поставить ${n} из ${spec.points}`}
                          aria-pressed={n === score}
                          onClick={() => grade(n)}
                        >
                          {n}
                        </button>
                      ))
                    ) : (
                      <input
                        className={inputClass + " max-w-24"}
                        aria-label={"Баллы за вопрос " + (index + 1)}
                        inputMode="numeric"
                        value={score ?? ""}
                        onChange={(e) => {
                          const s = e.target.value;
                          if (/^\d*$/.test(s) && Number(s) <= spec.points)
                            grade(s === "" ? undefined : Number(s));
                        }}
                      />
                    )}
                    <small>из {spec.points}</small>
                  </div>
                )}
              </div>
              {!locked && manual && (
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => grade(undefined)}
                >
                  {auto === undefined ? "Снять оценку" : "Вернуть автоматическую оценку"}
                </button>
              )}
            </div>
            {locked ? (
              <>
                {value && <p className={styles.message}>{value}</p>}
                <small>Тема · {draft.topics[id] ?? spec.topic ?? "Не указана"}</small>
              </>
            ) : (
              <>
                <label className={labelClass}>
                  Комментарий к ответу
                  <textarea
                    className={inputClass}
                    value={value}
                    rows={2}
                    placeholder="Что стоит исправить?"
                    maxLength={4000}
                    onChange={(e) => note(e.target.value)}
                  />
                </label>
                {owner && (
                  <QuickComments
                    key={owner}
                    owner={owner}
                    insert={(text) => note([value, text].filter(Boolean).join(" ").slice(0, 4000))}
                  />
                )}
                <label className={labelClass}>
                  Тема
                  <input
                    className={inputClass}
                    value={draft.topics[id] ?? spec.topic ?? ""}
                    maxLength={120}
                    onChange={(e) => change({ topics: { ...draft.topics, [id]: e.target.value } })}
                  />
                </label>
              </>
            )}
          </div>
          <div className={styles.panel}>
            <div className={styles.between}>
              <h2>{sum.remaining ? "Пока набрано" : "Итог"}</h2>
              {!locked && state}
            </div>
            {result}
            <div className={styles.stats}>
              <p>
                Проверено{" "}
                <b>
                  {sum.graded} из {rows.length}
                </b>
              </p>
              <p>
                Автоматически <b>{sum.graded - sum.manual}</b>
              </p>
              <p>
                Вручную <b>{sum.manual}</b>
              </p>
            </div>
            {locked ? (
              <div className={styles.message}>{draft.comment || "Без комментария"}</div>
            ) : (
              <label className={labelClass}>
                Комментарий ученику
                <textarea
                  className={inputClass}
                  placeholder="Итог по работе"
                  rows={3}
                  value={draft.comment}
                  maxLength={4000}
                  onChange={(e) => change({ comment: e.target.value })}
                />
              </label>
            )}
            {sum.remaining ? (
              <Button
                variant="primary"
                icon={ArrowRight}
                disabled={nextAnswer === null}
                onClick={() => {
                  if (nextAnswer !== null) show("answers", nextAnswer);
                }}
              >
                {nextAnswer === null ? "Поставьте балл" : "Следующий ответ"}
              </Button>
            ) : (
              <Button variant="primary" icon={Eye} onClick={() => show("summary")}>
                Посмотреть итог
              </Button>
            )}
            {locked ? (
              editAction
            ) : (
              <>
                {dirty && (
                  <Button disabled={!!saving || conflict} onClick={() => void save()}>
                    Сохранить проверку
                  </Button>
                )}
                <small className={styles.sync}>
                  <LockKeyhole size={15} />
                  {published
                    ? `Ученик видит прежний итог · ${published.points} из ${published.maximum_points}`
                    : "До публикации видите только вы"}
                </small>
                {!!manualOnly.size && (
                  <Suggestions
                    work={work.id}
                    item={item.id}
                    allowed={manualOnly}
                    draft={draft}
                    change={change}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
