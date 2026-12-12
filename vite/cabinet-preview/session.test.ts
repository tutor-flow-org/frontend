/// <reference lib="dom" />
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpAuthApi } from "../../src/features/identity/auth/api/http";
import { studentsApi } from "../../src/features/students/api/students";
import { lessonsApi } from "../../src/features/scheduling/api/lessons";
import { participantSchedule } from "../../src/features/scheduling/api/participant-schedule";
import { clearApiContext } from "../../src/shared/api/client";
import { testFetch } from "../../src/shared/api/test-fetch";
import { PreviewSession } from "./session";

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
  it("BR-012: отключение ученика сохраняет карточку и независимый просмотр взрослого", async () => {
    connect(new PreviewSession());
    const card = (await studentsApi.cards()).find((item) => item.hasStudentAccount)!;
    expect(await studentsApi.account(card.id)).toMatchObject({ display_name: card.name });
    await studentsApi.disconnectStudent(card.id);
    expect(await studentsApi.card(card.id)).toMatchObject({
      id: card.id,
      name: card.name,
      note: card.note,
      hasStudentAccount: false,
    });
    expect(await studentsApi.myCards("student")).toEqual([]);
    expect((await studentsApi.myCards("parent")).map((item) => item.id)).toEqual([card.id]);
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
