import { describe, expect, it } from "vitest";
import {
  previewText,
  examCode,
  sourceLabel,
  selectQuestions,
  sampleQuestions,
  toQuestion,
  topics,
} from "./exam-selection";
import { questionReady } from "./model";

const a = { code: "123ABC", text: "Пример 1" },
  b = { code: "ABC456", text: "Пример 2" };
describe("ЕГЭ · подбор", () => {
  it("показывает в списке разные примеры вместо повторяющегося заголовка", () => {
    expect(previewText("Инструкция\nПродолжение\nА\nБ\nВ\nГ\nД", 5)).toBe("А Б В Г Д");
    expect(previewText("Текст\n\nЗадание", 1)).toBe("Задание");
  });
  it("объединяет страницы без дублей и исключает ранее выданное конкретному ученику", () => {
    expect(selectQuestions([a, b, a], new Set([a.code]))).toEqual([b]);
    expect(selectQuestions([a, b, a], new Set())).toEqual([a, b]);
    expect(sampleQuestions([a, b], 1)).toHaveLength(1);
    expect(new Set(sampleQuestions([a, b], 3))).toEqual(new Set([a, b]));
    expect(sampleQuestions([a], 0)).toEqual([]);
  });
  it("оставляет слова выделенными и не превращает внешнее условие в ссылку", () => {
    const spec = toQuestion(
      { code: "AA1234", text: "**слово**\n1) [текст](https://example.com)" },
      2,
    );
    expect(spec.text).toBe("**слово**  \n1\\) \\[текст\\](https://example.com)");
  });
  it("добавляет условие и источник без выдуманного ключа", () => {
    expect(topics).toHaveLength(27);
    const added = toQuestion(a, 5);
    expect(added).toMatchObject({
      topic: "Паронимы",
      answer_key: null,
      text: a.text,
      points: 1,
      answer_type: "short",
    });
    expect(questionReady(added)).toBe(true);
    expect(examCode(added.source)).toBe(a.code);
    expect(sourceLabel(added.source)).toBe("ФИПИ ЕГЭ 123ABC");
    expect(sourceLabel("Задача 3 · 4")).toBe("Задача 3 · 4");
    expect(examCode("Учебник")).toBeNull();
    expect(toQuestion(b, 27).answer_type).toBe("free");
  });
});
