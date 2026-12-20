import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  Plus,
  Shuffle,
  X,
} from "lucide-react";
import { Button, IconButton } from "@/shared/cabinet/ui/button";
import { inputClass } from "@/shared/cabinet/ui/field-styles";
import { useSessionQueries, useSessionQuery } from "@/shared/api/query";
import { keys } from "@/shared/api/query-keys";
import { studentsApi } from "@/features/students/api/students";
import { getExamPage, type ExamQuestion } from "../../api/exam";
import { worksApi } from "../../api/works";
import { DESCRIPTION_LIMIT } from "../limits";
import { MAX_QUESTIONS } from "./model";
import {
  examCode,
  topics,
  toQuestion,
  selectQuestions,
  sampleQuestions,
  type ExamSelection,
  previewText,
} from "./exam-selection";
import type { TestDraft } from "./use-test-draft";
import styles from "./exam-bank.module.css";

type Props = {
  editor: TestDraft;
  selection: ExamSelection;
  update: (selection: ExamSelection) => void;
  onBuild: () => void;
};

function Result({
  number,
  question,
  seen,
  added,
  disabled,
  toggle,
  answer,
  onAnswer,
}: {
  number: number;
  question: ExamQuestion;
  seen: boolean;
  added: boolean;
  disabled: boolean;
  toggle: () => void;
  answer: string;
  onAnswer: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reveal, setReveal] = useState(false);
  const { code, text } = question;
  const visible = previewText(text, number);
  return (
    <article className={styles.result} data-added={added}>
      <header className={styles.row}>
        <div className={styles.labels}>
          <span>№ {number}</span>
          <small>{code}</small>
          {seen && <strong>Уже выдавали</strong>}
        </div>
        <Button
          size="sm"
          disabled={disabled}
          aria-pressed={added}
          aria-label={added ? "Убрать " + code + " из черновика" : "Добавить " + code}
          variant={added ? "default" : "primary"}
          icon={added ? Check : Plus}
          onClick={toggle}
        >
          {added ? "В черновике" : "Добавить"}
        </Button>
      </header>
      <p className={open ? styles.expanded : styles.snippet}>
        {(open ? text : visible)
          .split("**")
          .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
      </p>
      <div className={styles.row}>
        {visible !== text ? (
          <button
            type="button"
            className={styles.more}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <ChevronUp /> : <ChevronDown />}
            {open ? "Свернуть" : "Условие целиком"}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          className={styles.more}
          aria-expanded={reveal}
          onClick={() => setReveal(!reveal)}
        >
          {reveal ? <EyeOff /> : <Eye />}
          {reveal ? "Скрыть ответ" : "Ответ"}
        </button>
      </div>
      {reveal && (
        <div className={styles.key}>
          {!added ? (
            <>
              <span>ФИПИ не передаёт ключ. В черновике можно указать свой ответ.</span>
              <Button size="sm" disabled={disabled} onClick={toggle}>
                Добавить в черновик
              </Button>
            </>
          ) : (
            <label>
              {number === 27 ? "Образец ответа" : "Ключ для автопроверки"}
              <textarea
                className={inputClass}
                rows={2}
                maxLength={DESCRIPTION_LIMIT}
                value={answer}
                disabled={disabled}
                onChange={(event) => onAnswer(event.target.value)}
              />
              <small>
                {number === 27
                  ? "Сочинение проверяет репетитор."
                  : "Каждый допустимый ответ с новой строки. Без ключа проверка ручная."}
              </small>
            </label>
          )}
        </div>
      )}
    </article>
  );
}

export function ExamBank({ editor, selection, update, onBuild }: Props) {
  const { number, page, cardId, exclude } = selection;
  const cards = useSessionQuery(keys.teacherCards, studentsApi.cards);
  const students = cards.data?.filter((card) => card.status === "active") ?? [];
  const student = students.find((card) => card.id === cardId);
  const history = useSessionQuery(
    keys.workList({ card_id: cardId }),
    (signal) => worksApi.list({ card_id: cardId }, signal),
    !!student,
  );
  const seen = new Set(
    history.data
      ?.filter((work) => !work.cancelled_at)
      .flatMap((work) => work.progress?.flatMap((progress) => progress.exam_codes ?? []) ?? []),
  );
  const pages = useSessionQueries(
    number === null
      ? []
      : Array.from({ length: page + 1 }, (_, index) => ({
          key: keys.examPage(number, index),
          staleTime: Infinity,
          load: (signal: AbortSignal) => getExamPage(number, index, signal),
        })),
  );
  const last = pages.at(-1);
  const failure = pages.find((result) => result.isError);
  const next = last?.data?.next_page;
  const filtering = !!cardId && exclude && (!!student || cards.isPending || cards.isError);
  const blocked = filtering && (!student || !history.data || history.isError);
  const loaded = pages.flatMap((result) => result.data?.items ?? []);
  const questions = selectQuestions(loaded, filtering ? seen : new Set());
  const { items } = editor.draft;
  const canEdit = !editor.processing;
  const slots = MAX_QUESTIONS - items.length;
  const selected = new Set(items.map((item) => examCode(item.spec.source)));
  const pool = questions.filter((q) => !selected.has(q.code));
  const count = Math.min(slots, pool.length, 3);
  function remove(key: string) {
    editor.change({ ...editor.draft, items: items.filter((i) => i.key !== key) });
  }
  function add(batch: ExamQuestion[]) {
    if (number && batch.length && canEdit)
      editor.append(
        batch.map((q) => toQuestion(q, number)),
        "Русский язык · Практика ЕГЭ",
      );
  }
  return (
    <div className={styles.bank}>
      <section className={styles.selector} aria-label="ЕГЭ по русскому языку">
        <header className={styles.row}>
          <div className={styles.exam}>
            <span>
              <GraduationCap /> ЕГЭ · 2026
            </span>
            <h2>Русский язык</h2>
          </div>
          <a
            href="https://ege.fipi.ru/bank/index.php?proj=AF0ED3F2557F8FFC4C06F80B6803FD26"
            className={styles.source}
            target="_blank"
            rel="noopener noreferrer"
          >
            ФИПИ <ExternalLink />
          </a>
        </header>
        <div className={styles.numbers} role="group" aria-label="Номер задания">
          {topics.map((title, i) => (
            <button
              type="button"
              key={title}
              aria-label={`Номер ${i + 1} · ${title}`}
              title={title}
              aria-pressed={number === i + 1}
              onClick={() => {
                if (number === i + 1) {
                  void last?.refetch();
                  return;
                }
                update({ ...selection, number: i + 1, page: 0 });
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </section>
      <div className={styles.workspace}>
        <aside className={styles.draft} aria-label="Состав черновика">
          <div className={styles.basket} data-empty={items.length === 0 && !editor.error}>
            <div className={styles.row}>
              <h3>Черновик</h3>
              <b aria-live="polite">{items.length}</b>
            </div>
            {items.length === 0 ? (
              <p>Добавляйте задания разных номеров в одну работу.</p>
            ) : (
              <>
                <ol className={styles.items}>
                  {items.slice(-5).map((item, i) => {
                    const code = examCode(item.spec.source);
                    const pos = Math.max(items.length - 5, 0) + i + 1;
                    return (
                      <li key={item.key}>
                        <span>{pos}</span>
                        <div>
                          <b>{item.spec.topic || "Задание " + pos}</b>
                          {code && <small>ФИПИ · {code}</small>}
                        </div>
                        <IconButton
                          label={"Убрать из работы № " + pos}
                          icon={X}
                          disabled={!canEdit}
                          onClick={() => remove(item.key)}
                        />
                      </li>
                    );
                  })}
                </ol>
                {items.length > 5 && <small>Показаны последние пять</small>}
                <Button
                  variant="primary"
                  icon={ArrowRight}
                  onClick={onBuild}
                  aria-label="Собрать работу"
                >
                  <span className={styles.desktopLabel}>Собрать работу</span>
                  <span className={styles.mobileLabel}>Черновик · {items.length}</span>
                </Button>
              </>
            )}
            {editor.error ? (
              <div role="alert">
                {editor.error}
                <Button size="sm" onClick={() => void editor.save()}>
                  Повторить сохранение
                </Button>
              </div>
            ) : (
              items.length > 0 && (
                <small role="status">
                  {editor.saving ? "Сохраняем…" : editor.dirty ? "Есть изменения" : "Сохранено"}
                </small>
              )
            )}
            {slots <= 0 && <small>В работе уже {MAX_QUESTIONS} заданий.</small>}
          </div>
          <div className={styles.quick}>
            <h3>Быстрый подбор</h3>
            {cards.error ? (
              <Button onClick={() => void cards.refetch()}>Загрузить учеников</Button>
            ) : (
              <label>
                Для кого
                <select
                  className={inputClass}
                  value={student?.id ?? ""}
                  onChange={(event) =>
                    update({ ...selection, cardId: event.target.value, exclude: false })
                  }
                >
                  <option value="">Без привязки к ученику</option>
                  {students.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {student && (
              <label className={styles.exclude}>
                <input
                  type="checkbox"
                  checked={exclude}
                  onChange={(e) => update({ ...selection, exclude: e.target.checked })}
                />
                Без ранее выданных
              </label>
            )}
            {student && history.isError && (
              <div role="alert">
                История недоступна.{" "}
                <Button onClick={() => void history.refetch()}>Повторить</Button>
              </div>
            )}
            {student && history.isPending && <small role="status">Проверяем историю…</small>}
            <Button
              icon={Shuffle}
              disabled={!count || !canEdit || blocked}
              onClick={() => add(sampleQuestions(pool, count))}
            >
              {count ? "Добавить " + count : "Добавить случайные"}
            </Button>
            <small>Из загруженных, без повторов</small>
          </div>
        </aside>
        <section className={styles.results} aria-label="Подборка заданий">
          {number === null ? (
            <div className={styles.empty}>
              <BookOpen />
              <h2>Выберите номер задания</h2>
              <p>Загрузим подборку из открытого банка ФИПИ.</p>
            </div>
          ) : (
            <>
              <div className={styles.row}>
                <h2>
                  № {number} · {topics[number - 1]}
                </h2>
                {!!loaded.length && !blocked && (
                  <small aria-live="polite">Загружено · {questions.length}</small>
                )}
              </div>

              {!blocked &&
                questions.map((q) => {
                  const entry = items.find((i) => examCode(i.spec.source) === q.code);
                  return (
                    <Result
                      number={number}
                      key={number + q.code}
                      question={q}
                      seen={!!student && seen.has(q.code)}
                      added={!!entry}
                      answer={entry?.spec.answer_key ?? ""}
                      onAnswer={(key) =>
                        editor.change({
                          ...editor.draft,
                          items: items.map((item) =>
                            item === entry
                              ? { ...item, spec: { ...item.spec, answer_key: key || null } }
                              : item,
                          ),
                        })
                      }
                      disabled={!canEdit || (!entry && !slots)}
                      toggle={() => (entry ? remove(entry.key) : add([q]))}
                    />
                  );
                })}
              {failure ? (
                <div role="alert" className={styles.empty}>
                  <p>Не удалось загрузить задания ФИПИ. Черновик остался на месте.</p>
                  <Button onClick={() => void failure.refetch()}>Повторить</Button>
                </div>
              ) : last?.isFetching ? (
                <div role="status" className={styles.loading}>
                  <LoaderCircle className="motion-safe:animate-spin" />
                  Загружаем задания № {number}…
                </div>
              ) : (
                !blocked && (
                  <>
                    {!questions.length && (
                      <p role="status">
                        {filtering && loaded.length
                          ? "В этой подборке все задания уже выдавались."
                          : "В этой порции нет подходящих текстовых заданий."}
                      </p>
                    )}
                    {next != null && (
                      <Button icon={ArrowDown} onClick={() => update({ ...selection, page: next })}>
                        Загрузить ещё
                      </Button>
                    )}
                  </>
                )
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
