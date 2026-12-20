import type { ExamQuestion } from "../../api/exam";
import { blankQuestion } from "./model";

export const topics = [
  "Связь предложений",
  "Значение слова",
  "Стилистика текста",
  "Ударения",
  "Паронимы",
  "Лексические ошибки",
  "Формы слов",
  "Грамматические ошибки",
  "Корни слов",
  "Приставки",
  "Суффиксы",
  "Глаголы и причастия",
  "НЕ и НИ",
  "Правописание слов",
  "Н и НН",
  "Запятые в предложении",
  "Обособление",
  "Вводные конструкции",
  "Сложноподчинённые предложения",
  "Разные виды связи",
  "Пунктуационный анализ",
  "Средства выразительности",
  "Содержание текста",
  "Типы речи",
  "Лексический анализ",
  "Связь в тексте",
  "Сочинение",
];
// Формат для API и истории выдач. В интерфейсе используем отдельную подпись.
const prefix = "ФИПИ ЕГЭ · ";
export const examCode = (source: string | null | undefined) =>
  source?.startsWith(prefix) ? source.slice(prefix.length) : null;

export function sourceLabel(source: string) {
  const code = examCode(source);
  return code ? "ФИПИ ЕГЭ " + code : source;
}

export function toQuestion(q: ExamQuestion, number: number) {
  return {
    ...blankQuestion(),
    // ФИПИ размечает выделенные слова. Остальной текст не должен создавать ссылки и списки.
    text: q.text
      .replace(/[\\[\]<>`_$#]/g, "\\$&")
      .replace(/^(\d+)([.)]) /gm, "$1\\$2 ")
      .replaceAll("\n", "  \n"),
    answer_type: number === 27 ? ("free" as const) : ("short" as const),
    source: prefix + q.code,
    topic: topics[number - 1] ?? null,
  };
}

// Сначала показываем различающиеся предложения, полный текст доступен в карточке.
export function previewText(text: string, number: number) {
  const body = text.split("\n\n").at(-1) ?? text;
  const lines = body.split("\n");
  const content =
    number === 5 && lines.length > 5
      ? lines.slice(-5)
      : number >= 4 && number <= 20 && number !== 8 && lines.length > 1
        ? lines.slice(1)
        : lines;
  const preview = content.join(" ");
  if (preview.length <= 200) return preview;
  const end = preview.lastIndexOf(" ", 200);
  return preview.slice(0, end > 100 ? end : 200) + "…";
}

export function selectQuestions(items: ExamQuestion[], skip: ReadonlySet<string>) {
  const result = new Map<string, ExamQuestion>();
  for (const question of items) {
    if (!skip.has(question.code) && !result.has(question.code)) result.set(question.code, question);
  }
  return [...result.values()];
}

export function sampleQuestions(available: ExamQuestion[], limit: number) {
  const pool = [...available];
  const selected: ExamQuestion[] = [];
  while (pool.length && selected.length < limit) {
    const [picked] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    if (picked) selected.push(picked);
  }
  return selected;
}

export type ExamSelection = {
  number: number | null;
  page: number;
  cardId: string;
  exclude: boolean;
};
export const initialSelection: ExamSelection = {
  number: null,
  page: 0,
  cardId: "",
  exclude: false,
};
