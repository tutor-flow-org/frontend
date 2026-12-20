import { useState } from "react";
import { ArrowRight, Check, Info, RotateCcw, X, Zap } from "lucide-react";
import { Button } from "@/shared/cabinet/ui/button";
import { ShortAnswer } from "./short-answer";
import {
  numbers,
  instructions,
  titles,
  rounds,
  matches,
  formatError,
  type PracticeNumber,
} from "./russian";
import styles from "./study.module.css";

function ExerciseText({ number, lines }: { number: PracticeNumber; lines: string[] }) {
  if (number === 4)
    return (
      <div className={styles.scene}>
        <ol>
          {lines.map((word, i) => (
            <li key={word}>
              <small>{i + 1})</small>
              <span>
                {word.split(/([А-ЯЁ])/).map((part, k) => (k % 2 ? <b key={k}>{part}</b> : part))}
              </span>
            </li>
          ))}
        </ol>
        <div className={styles.art}>
          <i />
          <img src="/student-tasks/fennec-headphones.webp" alt="" />
          <i />
        </div>
      </div>
    );
  return (
    <div className={number === 5 ? styles.paronyms : styles.punctuation}>
      {lines.map((line) => (
        <p key={line}>
          {line
            .split(/([А-ЯЁ]{2,}|\(\d+\))/)
            .map((part, k) => (k % 2 ? <b key={k}>{part}</b> : part))}
        </p>
      ))}
    </div>
  );
}

export function RussianPractice({ initial }: { initial: number }) {
  const [round, setRound] = useState(0);
  const [number, select] = useState<PracticeNumber>(numbers.find((n) => n === initial) ?? 4);
  const [answers, write] = useState<Partial<Record<PracticeNumber, string>>>({});
  const [checked, mark] = useState<PracticeNumber[]>([]);
  const [summary, finish] = useState(false);
  const set = rounds[round]!;
  const current = set[number];
  const answered = checked.includes(number);
  const value = answers[number] ?? "";
  const correct = (n: PracticeNumber) => matches(n, answers[n] ?? "", set[n].key);
  const next = numbers.find((n) => !checked.includes(n));
  function restart() {
    setRound((round + 1) % rounds.length);
    write({});
    mark([]);
    finish(false);
    select(4);
  }
  return (
    <section aria-label="Тренажёр ЕГЭ">
      <div className={styles.head}>
        <div>
          <div className={styles.caption}>
            <b className={styles.practice}>
              <Zap size={15} />
              Тренажёр
            </b>
            ЕГЭ по русскому языку
          </div>
          <h1>
            {summary
              ? "Верно " + numbers.filter(correct).length + " из 3"
              : "№ " + number + " " + titles[number]}
          </h1>
        </div>
        <nav className={styles.numbers} aria-label="Номера заданий ЕГЭ">
          {numbers.map((n) => (
            <button
              type="button"
              key={n}
              aria-label={
                "№ " +
                n +
                " " +
                titles[n] +
                (checked.includes(n) ? (correct(n) ? ", верно" : ", ошибка") : "")
              }
              aria-current={!summary && number === n ? "step" : undefined}
              onClick={() => {
                select(n);
                finish(false);
              }}
            >
              {n}
              {checked.includes(n) && (
                <span className={correct(n) ? styles.good : styles.miss}>
                  {correct(n) ? <Check /> : <X />}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>
      {summary ? (
        <div className={styles.exercise}>
          <div className={styles.body}>
            {numbers.map((n) => (
              <button
                key={n}
                className={styles.review}
                onClick={() => {
                  select(n);
                  finish(false);
                }}
              >
                № {n} {titles[n]}
                <span>
                  {correct(n) ? "Верно" : "Разобрать ошибку"} <ArrowRight size={17} />
                </span>
              </button>
            ))}
          </div>
          <div className={styles.foot}>
            <small>Без оценки</small>
            <Button variant="primary" icon={RotateCcw} onClick={restart}>
              Следующий набор
            </Button>
          </div>
        </div>
      ) : (
        <form
          className={styles.exercise}
          onSubmit={(event) => {
            event.preventDefault();
            if (!answered && value && !formatError(number, value)) mark([...checked, number]);
          }}
        >
          <div className={styles.body + " " + (number === 4 ? styles.tint : "")}>
            <h2>{instructions[number]}</h2>
            <ExerciseText number={number} lines={current.lines} />
            <ShortAnswer
              number={number}
              value={value}
              onChange={(text) => write({ ...answers, [number]: text })}
              readOnly={answered}
            />
            {answered && (
              <div
                role="status"
                className={styles.feedback + " " + (correct(number) ? "" : styles.incorrect)}
              >
                <strong>
                  {correct(number) ? "Верно!" : "Есть ошибка."} Правильный ответ — {current.key}
                </strong>
                {current.explanation}
              </div>
            )}
          </div>
          <div className={styles.foot}>
            <small>
              <Info size={16} />
              Без оценки. Разбор после ответа
            </small>
            {answered ? (
              <div className={styles.actions}>
                <Button
                  type="button"
                  onClick={() => {
                    mark(checked.filter((n) => n !== number));
                    write({ ...answers, [number]: "" });
                  }}
                >
                  Ещё раз
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => (next ? select(next) : finish(true))}
                >
                  {next ? "Дальше" : "Итоги"} <ArrowRight />
                </Button>
              </div>
            ) : (
              <Button
                type="submit"
                variant="primary"
                disabled={!value || !!formatError(number, value)}
              >
                Проверить <Check />
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
