/// <reference lib="dom" />
import { groupsApi } from "../../src/features/groups/api/groups";
import { assignmentsApi } from "../../src/features/assignments/api/assignments";
import { interactiveTestsApi } from "../../src/features/assignments/api/interactive-tests";
import { studyApi } from "../../src/features/assignments/api/study";
import { worksApi } from "../../src/features/assignments/api/works";
import { questionSpec } from "../../src/features/assignments/ui/tests/model";
import { learningProgress } from "../../src/features/students/ui/teacher/progress";
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpAuthApi } from "../../src/features/identity/auth/api/http";
import { studentsApi } from "../../src/features/students/api/students";
import { lessonsApi } from "../../src/features/scheduling/api/lessons";
import { participantSchedule } from "../../src/features/scheduling/api/participant-schedule";
import { clearApiContext } from "../../src/shared/api/client";
import { testFetch } from "../../src/shared/api/test-fetch";
import { PreviewSession } from "./session";
import { childAccountsApi } from "../../src/features/identity/child-accounts/api";

function connect(session: PreviewSession) {
  clearApiContext();
  vi.stubGlobal(
    "fetch",
    testFetch(async (path: string, init: RequestInit = {}) => {
      const result = session.request(
        init.method ?? "GET",
        path.replace(/^\/api\/v1/, ""),
        init.body ? JSON.parse(String(init.body)) : {},
      );
      return new Response(result.status === 204 ? null : JSON.stringify(result.body), {
        status: result.status,
        headers: {
          "Content-Type": result.status >= 400 ? "application/problem+json" : "application/json",
        },
      });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearApiContext();
});

describe("просмотр рабочих кабинетов через существующие HTTP-адаптеры", () => {
  it("BR-061 BR-122: очередь без результата и снимок получателей читаются через те же API", async () => {
    const session = new PreviewSession();
    connect(session);
    const from = new Date(Date.now() - 14 * 86400000).toISOString();
    const to = new Date(Date.now() + 86400000).toISOString();
    const pending = await lessonsApi.needsCompletion(from, to);
    expect(pending.length).toBeGreaterThan(0);
    expect(
      pending.every((item) => item.status === "scheduled" && Date.parse(item.endsAt) <= Date.now()),
    ).toBe(true);
    const lesson = pending[0]!;
    const recipients = session.request("GET", `/lessons/${lesson.id}/assignment-recipients`)
      .body as { card_id: string; eligible: boolean }[];
    expect(recipients).toContainEqual({
      card_id: lesson.cardId,
      name: lesson.participants?.[0]?.name,
      eligible: true,
    });
    await lessonsApi.attendance(lesson, "no_show");
    expect((await lessonsApi.needsCompletion(from, to)).some((item) => item.id === lesson.id)).toBe(
      false,
    );
  });
  it("BR-019 BR-020 BR-100: детский вход доступен взрослому без роли учителя и сохраняет идентичность", async () => {
    const session = new PreviewSession();
    session.configure({ scenario: "data", roles: ["adult"] });
    connect(session);
    const cards = await studentsApi.myCards("parent");
    const card = cards[1]!;
    expect((await childAccountsApi.status(cards[0]!.id)).can_create).toBe(false);
    expect((await childAccountsApi.status(card.id)).can_create).toBe(true);
    const created = await childAccountsApi.create(card.id);
    expect((await childAccountsApi.status(card.id)).can_create).toBe(false);
    await expect(childAccountsApi.create(card.id)).rejects.toMatchObject({ status: 409 });
    const reset = await childAccountsApi.reset(created.account_id);
    expect(reset.account_id).toBe(created.account_id);
    expect(reset.password).not.toBe(created.password);
    await childAccountsApi.offer(card.id, "preview-other-adult");
    expect((await childAccountsApi.list())[0]?.pending_manager_id).toBe("preview-other-adult");
    await childAccountsApi.cancelTransfer(created.account_id);
    expect((await childAccountsApi.list())[0]?.pending_manager_id).toBeNull();
    await childAccountsApi.release(created.account_id);
    expect(await childAccountsApi.list()).toEqual([]);
    await expect(childAccountsApi.reset(created.account_id)).rejects.toMatchObject({ status: 403 });
    expect((await childAccountsApi.status(card.id)).management?.account_id).toBe(
      created.account_id,
    );
  });
  it("BR-012: отключение ученика сохраняет карточку и независимый просмотр взрослого", async () => {
    connect(new PreviewSession());
    const card = (await studentsApi.cards()).find((item) => item.hasStudentAccount)!;
    expect(await studentsApi.account(card.id)).toMatchObject({ display_name: card.name });
    const adultCards = await studentsApi.myCards("parent");
    await studentsApi.disconnectStudent(card.id);
    expect(await studentsApi.card(card.id)).toMatchObject({
      id: card.id,
      name: card.name,
      note: card.note,
      hasStudentAccount: false,
    });
    expect(await studentsApi.myCards("student")).toEqual([]);
    expect((await studentsApi.myCards("parent")).map((item) => item.id)).toEqual(
      adultCards.map((item) => item.id),
    );
  });
  it("читает роли и сохраняет профиль только в своей сессии", async () => {
    const session = new PreviewSession();
    connect(session);
    expect(await httpAuthApi.cabinets()).toEqual({
      teacherEnabled: true,
      studentAvailable: true,
      parentAvailable: true,
    });
    const initialProfile = await httpAuthApi.profile();
    await httpAuthApi.updateProfile({ displayName: "Тестовое имя", timezone: "Europe/Moscow" });
    expect((await httpAuthApi.profile()).displayName).toBe("Тестовое имя");
    await httpAuthApi.updateProfile({ displayName: "Только имя" });
    expect(await httpAuthApi.profile()).toEqual({
      displayName: "Только имя",
      timezone: "Europe/Moscow",
    });
    connect(new PreviewSession());
    expect(await httpAuthApi.profile()).toEqual(initialProfile);
    connect(session);
    expect(await httpAuthApi.profile()).toEqual({
      displayName: "Только имя",
      timezone: "Europe/Moscow",
    });
  });

  it("создаёт, изменяет и архивирует карточку настоящими адаптерами", async () => {
    connect(new PreviewSession());
    const card = await studentsApi.create("Новый ученик", "Заметка");
    const updated = await studentsApi.edit(card, { name: "Изменённое имя" });
    expect((await studentsApi.card(updated.id)).name).toBe("Изменённое имя");
    expect((await studentsApi.archive(updated)).status).toBe("archived");
    expect((await studentsApi.restore(updated)).status).toBe("active");
  });

  it("отражает изменение занятия в кабинете ученика и отклоняет старую версию", async () => {
    connect(new PreviewSession());
    const [lesson] = await lessonsApi.list("2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z");
    expect(lesson).toBeDefined();
    const updated = await lessonsApi.update(lesson!, { title: "Новое название" });
    const own = await participantSchedule.lessons(
      "student",
      updated.cardId,
      "2000-01-01T00:00:00Z",
      "2100-01-01T00:00:00Z",
    );
    expect(own.find((item) => item.id === lesson!.id)?.title).toBe("Новое название");
    await expect(lessonsApi.update(lesson!, { title: "Устаревшее" })).rejects.toMatchObject({
      status: 409,
    });
    const created = await lessonsApi.create({
      cardId: updated.cardId,
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      durationMinutes: 45,
      title: "Новое занятие",
      clientRequestId: "preview-create",
      price: "2400.00",
    });
    expect(created.participants?.[0]?.price.amount).toBe("2400.00");
  });

  it("показывает пустой список, временную ошибку с повтором и честный отказ неизвестного действия", async () => {
    const session = new PreviewSession();
    connect(session);
    session.configure({ scenario: "empty", roles: ["student"] });
    expect(await studentsApi.myCards("student")).toEqual([]);
    expect((await httpAuthApi.cabinets()).teacherEnabled).toBe(false);
    session.configure({ scenario: "error", roles: ["teacher", "student", "adult"] });
    await expect(studentsApi.cards()).rejects.toMatchObject({ status: 503 });
    session.recover();
    expect((await studentsApi.cards()).length).toBeGreaterThan(0);
    expect(session.request("POST", "/future-operation", {}).status).toBe(501);
  });
});

it.each([false, true])(
  "снимок теста, повторная сдача и прогресс, бумажная работа = %s",
  async (paper) => {
    const session = new PreviewSession();
    connect(session);
    const card = (await studentsApi.myCards("student"))[0]!;
    const source = (await assignmentsApi.list())[0]!;
    const questions = await studyApi.prepare({ mode: "extract", assignment_ids: [source.id] });
    const input = {
      title: source.title,
      items: questions.map((q) => ({ question: questionSpec(q) })),
      time_limit_seconds: null,
      shuffle: true,
    };
    const test = await interactiveTestsApi.create(input);
    const batch = await worksApi.create({
      items: [{ test_id: test.id, test_version: test.content_version, paper }],
      card_ids: [card.id],
      group_ids: [],
      title: test.title,
      opens_at: null,
      due_at: null,
      allow_late: false,
    });
    const work_id = batch.works[0]!.id;
    const item_id = batch.item_ids[0]!;
    const target = { card_id: card.id, work_id, item_id };
    await interactiveTestsApi.update(test.id, { ...input, title: "Следующая версия" });
    const detail = async () => (await worksApi.studentDetail(card.id, work_id)).items![0]!;
    const item = await detail();
    expect(item.test?.title).toBe(source.title);
    expect(item.test?.items[0]).not.toHaveProperty("answer_key");
    const [first, second] = test.items;
    if (paper) {
      const pages = ["data:image/png;base64,iVBORw0KGgo=", "data:image/jpeg;base64,/9j/"];
      const submit = { ...target, paper_version: item.paper_version!, pages };
      await expect(
        studyApi.submit({ ...submit, paper_version: "0".repeat(64) }),
      ).rejects.toMatchObject({ code: "assignment_test_version_conflict" });
      const saved = await studyApi.submit(submit);
      expect((await studyApi.submit({ ...submit, pages: [pages[0]!] })).revision).toBe(
        saved.revision,
      );
      expect(await studyApi.pages(work_id, item_id, new AbortController().signal)).toEqual(pages);
    } else {
      const attempt = await worksApi.startTest(target);
      const answer = await worksApi.saveTestAnswer(target, first!.id, "5", attempt.revision);
      expect((await detail()).attempt?.answers[first!.id]).toEqual("5");
      const next = await worksApi.saveTestAnswer(
        target,
        second!.id,
        "Обоснование",
        answer.revision,
      );
      const saved = await worksApi.submitTest(target, next.revision);
      expect((await worksApi.submitTest(target, next.revision)).revision).toBe(saved.revision);
    }
    expect((await detail()).result).toBeFalsy();
    expect((await studyApi.suggestions(work_id, item_id)).length).toBe(paper ? 2 : 1);
    const scores = paper ? { [first!.id]: 1, [second!.id]: 1 } : { [second!.id]: 1 };
    const data = {
      revision: 0,
      manual_points: scores,
      comments: { [second!.id]: "Проверьте знак" },
      publish: true,
    };
    await worksApi.saveReview(work_id, item_id, data);
    expect((await detail()).result?.keys[second!.id]?.comment).toBe("Проверьте знак");
    await worksApi.saveReview(work_id, item_id, {
      ...data,
      revision: 1,
      publish: false,
      manual_points: { ...scores, [second!.id]: 0 },
    });
    const rows = await worksApi.list({ card_id: card.id });
    expect(rows[0]?.progress?.[0]?.questions?.map((q) => q.id)).toEqual(
      paper ? [first!.id, second!.id] : [second!.id, first!.id],
    );
    expect((await worksApi.list())[0]?.progress?.[0]?.questions).toEqual([]);
    const progress = learningProgress(rows);
    expect(progress).toMatchObject({
      count: 1,
      points: 2,
      maximum: 3,
      topics: [{ name: "Уравнения", misses: 1 }],
    });
    expect((await detail()).result?.points).toBe(2);
  },
);

it("проверяет версию перед печатью и выдачей, объединяет учеников и группы", async () => {
  connect(new PreviewSession());
  const group = (await worksApi.groups())[0]!;
  const members = await groupsApi.members(group.id);
  const material = (await assignmentsApi.list())[0]!;
  const questions = await studyApi.prepare({ mode: "extract", assignment_ids: [material.id] });
  const input = {
    title: material.title,
    items: questions.map((q) => ({ question: questionSpec(q) })).reverse(),
    shuffle: false,
    time_limit_seconds: null,
  };
  const test = await interactiveTestsApi.create(input);
  const preview = await interactiveTestsApi.preview(test.id, test.content_version);
  expect(preview.items.map((q) => q.text)).toEqual(input.items.map((item) => item.question.text));
  const assignment = {
    items: [{ test_id: test.id, test_version: test.content_version, paper: true }],
    card_ids: [members[0]!.card_id],
    group_ids: [group.id],
    title: test.title,
    opens_at: null,
    due_at: null,
    allow_late: false,
  };
  const batch = await worksApi.create(assignment);
  expect(batch.works.map((w) => w.card_id).sort()).toEqual(members.map((m) => m.card_id).sort());
  await interactiveTestsApi.update(test.id, { ...input, title: "Изменено" });
  await expect(interactiveTestsApi.preview(test.id, test.content_version)).rejects.toMatchObject({
    code: "assignment_test_version_conflict",
  });
  await expect(worksApi.create(assignment)).rejects.toMatchObject({
    code: "assignment_test_version_conflict",
  });
  const issued = await worksApi.detail(batch.works[0]!.id);
  expect(issued.items[0]?.test?.items.map((q) => q.text)).toEqual(preview.items.map((q) => q.text));
});
