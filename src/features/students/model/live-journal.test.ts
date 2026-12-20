import { describe, it, expect } from "vitest";
import { toLesson, type LiveLesson } from "../../scheduling/api/lessons";
import type { TeacherCard } from "../api/students";
import { buildJournal } from "./live-journal";

const card: TeacherCard = {
  id: "a",
  name: "Иван Белов",
  note: "Секрет",
  hasStudentAccount: false,
  status: "active",
};
const second = { ...card, id: "b", name: "Анна Белова" };
const clock = {
  today: "2026-12-16",
  instant: Date.parse("2026-12-16T12:00Z"),
  timezone: "Europe/Moscow",
  period: 14,
};
function lesson(id: string, startsAt: string, patch: Partial<LiveLesson> = {}): LiveLesson {
  const first = {
    card_id: "a",
    name: card.name,
    attendance: "present" as const,
    price: { amount: "1900.00" },
    profile_id: null,
    profile_subject: null,
    cancelled: false,
    confirmation: { state: "not_required" as const, deadline: null },
  };
  return {
    ...toLesson({
      id,
      starts_at: startsAt,
      duration_minutes: 60,
      title: "Тема",
      subject: null,
      cancellation_reason: null,
      cancelled: false,
      outcome: "held",
      version: 1,
      group: null,
      meeting_url: null,
      participants: [first, { ...first, card_id: "b", attendance: "absent", name: second.name }],
    }),
    ...patch,
  };
}
const old = lesson("1", "2026-11-30T12:00Z");
const recent = lesson("2", "2026-12-15T21:15Z");
const test = {
  item_id: "test",
  title: "Тест",
  submitted_at: recent.startsAt,
  published_at: recent.startsAt,
  points: 3,
  maximum_points: 4,
  questions: [],
};
const work = {
  card_id: "a",
  lesson_id: "2",
  title: "Работа",
  created_at: recent.startsAt,
  cancelled_at: null,
  due_at: null,
  progress: [test],
};

describe("журнал репетитора", () => {
  it("связывает оценки и отметки группового урока с конкретным участником и днём его преподавателя", () => {
    const [a, b] = buildJournal(
      [card, second],
      [old, recent],
      [work],
      new Map([["a", 190050]]),
      clock,
    );
    expect(a?.stats).toEqual({ attendance: 100, average: 75 });
    expect(a?.recentLessons).toMatchObject([
      { date: "2026-12-16", homework: { done: 3, total: 4 } },
    ]);
    expect(a?.balance).toBe(-190050);
    expect(a?.goal).toBe("");
    expect(b?.stats).toEqual({ attendance: 0, average: null });
    expect(b?.recentLessons[0]?.label).toBe("Пропуск");
    expect(b?.latest).toBeNull();
    expect(
      buildJournal([card], [old, recent], [], undefined, { ...clock, period: 31 })[0]
        ?.recentLessons,
    ).toHaveLength(2);
  });
  it("не считает отмены, неподтверждённые результаты, переносы и будущие занятия пропусками", () => {
    const next = lesson("3", "2026-12-17T10:00Z", {
      status: "scheduled",
      originalDate: "2026-12-10",
    });
    const [a] = buildJournal(
      [card],
      [
        lesson("4", "2026-12-21T11:00Z", { status: "scheduled" }),
        next,
        { ...recent, status: "cancelled" },
        { ...recent, status: "scheduled" },
        { ...recent, status: "no_show" },
      ],
      [],
      undefined,
      clock,
    );
    expect(a?.next).toBe(next);
    expect(a?.balance).toBeNull();
    expect(a?.stats.attendance).toBeNull();
    expect(a?.recentLessons.map((l) => l.label ?? l.status)).toEqual([
      "moved",
      "cancelled",
      "Нет отметки",
      "Не состоялся",
    ]);
  });
  it("различает проверку, просрочку, нулевой результат и недоступные данные", () => {
    const row = (progress: typeof work.progress | null, due_at: string | null = null) =>
      buildJournal(
        [card],
        [recent],
        progress ? [{ ...work, progress, due_at }] : undefined,
        new Map(),
        clock,
      )[0]!;
    expect(row(null).recentLessons[0]?.label).toBe("Нет данных");
    expect(row([]).latest?.label).toBe("Задано");
    expect(row([{ ...test, points: 0 }]).stats.average).toBe(0);
    const waiting = { ...test, published_at: null };
    const [pending] = buildJournal(
      [card],
      [recent],
      [{ ...work, progress: [waiting] }],
      new Map(),
      clock,
    );
    expect(pending?.stats.average).toBeNull();
    expect(pending?.latest?.label).toBe("На проверке");
    const [missing] = buildJournal(
      [card],
      [recent],
      [{ ...work, due_at: recent.startsAt, progress: [{ ...waiting, submitted_at: null }] }],
      new Map(),
      clock,
    );
    expect(missing?.latest?.label).toBe("Не сдано");
    expect(missing?.stats.average).toBeNull();
  });
});
