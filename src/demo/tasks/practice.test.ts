import { describe, expect, it } from "vitest";
import {
  getPractice,
  pickTask,
  practiceEvidence,
  practiceNumbers,
  recordPractice,
} from "./practice";
import { bankTasks } from "./bank";
import { isAutoChecked } from "./check";

describe("тренажёр", () => {
  it("номера — только с задачами автопроверки", () => {
    const numbers = practiceNumbers("ege-math-profile");
    expect(numbers.has(6)).toBe(true);
    expect(numbers.has(13)).toBe(false);
  });

  it("по номеру: сначала свежие задачи банка, потом аналоги", () => {
    const recent: string[] = [];
    const bank = bankTasks.filter(
      (task) => task.exam === "ege-math-profile" && task.number === 6 && isAutoChecked(task),
    );
    expect(bank.length).toBeGreaterThan(0);
    for (let seed = 0; seed < bank.length; seed += 1) {
      const task = pickTask("number", {
        exam: "ege-math-profile",
        number: 6,
        weak: [],
        seed,
        recent,
      });
      expect(task?.id).toBeDefined();
      if (!task) throw new Error("Свежая задача отсутствует");
      expect(bank.map((item) => item.id)).toContain(task.id);
      expect(recent).not.toContain(task.id);
      recent.push(task.id);
    }
    expect([...recent].sort()).toEqual(bank.map((task) => task.id).sort());
    const analog = pickTask("number", {
      exam: "ege-math-profile",
      number: 6,
      weak: [],
      seed: 42,
      recent,
    });
    expect(analog).toMatchObject({ number: 6, source: "ai", verified: true });
    expect(recent).not.toContain(analog?.id);
  });

  it("слабые места — по слабым номерам; ошибка попадает в «Мои ошибки» и в прогресс", () => {
    const task = pickTask("weak", { exam: "ege-math-profile", weak: [4], seed: 3, recent: [] });
    expect(task?.number).toBe(4);
    if (!task) return;
    const before = getPractice().weekSolved;
    const at = Date.parse("2026-11-17T10:00:00Z");
    recordPractice(task, false, at);
    expect(getPractice().mistakes[0]?.id).toBe(task.id);
    expect(getPractice().weekSolved).toBe(before + 1);
    expect(getPractice().log.at(-1)).toMatchObject({ taskId: task.id, correct: false, at });
    expect(
      pickTask("mistakes", { exam: "ege-math-profile", weak: [], seed: 1, recent: [] })?.id,
    ).toBe(task.id);
    expect(practiceEvidence("ege-math-profile")["n:4"]).toEqual({ correct: 0, total: 1 });
    recordPractice(task, true);
    expect(getPractice().mistakes).toHaveLength(0);
    expect(practiceEvidence("ege-math-profile")["n:4"]).toEqual({ correct: 1, total: 2 });
  });
});
