import { StudyPreview } from "./study.ts";
import type { Schema } from "../../src/shared/api/schema";
import { randomUUID } from "node:crypto";
import { zonedToUtc } from "../../src/shared/dates/zoned.ts";
import type { OwnLesson } from "../../src/features/scheduling/api/participant-schedule";

export type PreviewRole = "teacher" | "student" | "adult";
export type Scenario = "data" | "empty" | "error" | "slow";
export type PreviewOptions = { scenario: Scenario; roles: PreviewRole[] };
type Body = Record<string, unknown>;
type Card = {
  id: string;
  name: string;
  notes: string | null;
  account_id: string | null;
  archived: boolean;
};
type Lesson = Omit<
  OwnLesson,
  "card_id" | "participation_cancelled" | "can_reply" | "confirmation"
> & {
  private_notes: string | null;
  cancellation_reason: string | null;
  completion_notes: string | null;
  participants: {
    card_id: string;
    name: string;
    attendance: string;
    price: { amount: string; currency: "RUB" };
    profile_id: string | null;
    profile_subject: string | null;
    cancelled: boolean;
    confirmation: OwnLesson["confirmation"];
  }[];
};
export type Reply = { status: number; body: unknown; mediaType?: string };
const ok = (body: unknown, status = 200): Reply => ({ status, body: structuredClone(body) });
const problem = (status: number, code: string, detail: string): Reply =>
  ok({ status, code, detail, title: detail }, status);
const page = (items: unknown[]) => ok({ items, next_after: null });
const price = { amount: "1900.00", currency: "RUB" as const };
const text = (value: unknown) => (typeof value === "string" ? value : null);

/** Только HTTP-фикстуры для локального просмотра. Не реализация серверных бизнес-правил. */
export class PreviewSession {
  options: PreviewOptions = { scenario: "data", roles: ["teacher", "student", "adult"] };
  readonly accountId = randomUUID();
  readonly csrf = randomUUID();
  authenticated = true;
  private profile = { display_name: "Анна (тестовый профиль)", timezone: "Asia/Novosibirsk" };
  private settings: Body = { default_price: price, duration_minutes: 60 };
  private cards: Card[] = [];
  private readonly groupId = randomUUID();
  private groupCards: Card[] = [];
  private adultCards = new Set<string>();
  private lessons: Lesson[] = [];
  private responsibilities = new Map<string, string>();
  private profiles = new Map<string, Body[]>();
  private blocks: Body[] = [];
  private children = new Map<string, Schema<"ChildManagementView">>();

  constructor() {
    this.seed();
  }

  configure(options: PreviewOptions) {
    this.options = structuredClone(options);
    this.authenticated = true;
    this.profile = { display_name: "Анна (тестовый профиль)", timezone: "Asia/Novosibirsk" };
    this.settings = { default_price: price, duration_minutes: 60 };
    this.seed();
  }

  recover() {
    this.options.scenario = "data";
  }

  private study = new StudyPreview(true);
  private originalTimes = new Map<string, string>();
  private seed() {
    this.originalTimes.clear();
    this.study = new StudyPreview(this.options.scenario === "empty");
    this.cards =
      this.options.scenario === "empty"
        ? []
        : ["Александр Иванов", "Мария Смирнова", "Дмитрий Петров"].map((name, index) => ({
            id: randomUUID(),
            name,
            notes: "Учебная карточка для просмотра интерфейса",
            account_id: index === 0 ? this.accountId : null,
            archived: false,
          }));
    this.groupCards = this.cards.slice(0, 2);
    this.adultCards = new Set(this.groupCards.map((card) => card.id));
    this.profiles.clear();
    this.responsibilities.clear();
    this.children.clear();
    this.blocks = [];
    this.lessons = this.cards.flatMap((card, index) => {
      this.profiles.set(card.id, [
        {
          id: randomUUID(),
          card_id: card.id,
          price,
          subject: "Математика",
          level: "11 класс",
          goal: "Подготовка к ЕГЭ",
          duration: "60 минут",
          description: null,
        },
      ]);
      return [-1, 0, 1, 3].map((offset) => {
        const start = new Date();
        // 12:00–16:00 в часовом поясе тестового профиля, относительно текущего дня.
        start.setUTCHours(5 + index * 2, 0, 0, 0);
        start.setUTCDate(start.getUTCDate() + offset);
        return this.makeLesson({
          starts_at: start.toISOString(),
          duration_minutes: 60,
          title: "Подготовка к ЕГЭ",
          participants: [{ card_id: card.id }],
        });
      });
    });
  }

  private makeLesson(body: Body): Lesson {
    const participants = Array.isArray(body.participants) ? (body.participants as Body[]) : [];
    return {
      id: randomUUID(),
      starts_at: String(body.starts_at),
      duration_minutes: Number(body.duration_minutes),
      title: text(body.title),
      subject: "Математика",
      private_notes: null,
      cancellation_reason: null,
      completion_notes: null,
      meeting_url: null,
      cancelled: false,
      outcome: "unrecorded",
      series_id: null,
      version: 1,
      group: null,
      participants: participants.map((input) => ({
        card_id: String(input.card_id),
        name: this.cards.find((card) => card.id === input.card_id)?.name ?? "Ученик",
        attendance: "unmarked",
        price: {
          amount: text((input.price as { amount?: unknown } | null)?.amount) ?? price.amount,
          currency: "RUB",
        },
        profile_id: text(input.profile_id),
        profile_subject: "Математика",
        cancelled: false,
        confirmation: { state: "not_required", deadline: null, replied_at: null },
      })),
    };
  }

  request(method: string, path: string, body: Body = {}): Reply {
    const url = new URL(path, "http://preview.local");
    const route = url.pathname;
    if (route === "/auth/csrf" && method === "GET") return ok({ csrf_token: this.csrf });
    if (route === "/auth/login" && method === "POST") {
      this.authenticated = true;
      return ok({}, 204);
    }
    if (route === "/auth/session" && method === "DELETE") {
      this.authenticated = false;
      return ok({}, 204);
    }
    if (!this.authenticated)
      return problem(
        401,
        "authentication_required",
        "Войдите в тестовую сессию или сбросьте просмотр.",
      );
    if (route === "/me" && method === "GET")
      return ok({
        id: this.accountId,
        roles: this.options.roles,
        login_contact: { type: "email", value: "preview@example.test" },
        workspace_id: this.accountId,
      });
    if (route === "/me/profile") {
      if (method === "PATCH") {
        if (body.display_name !== undefined)
          this.profile.display_name = text(body.display_name) ?? "";
        if (body.timezone !== undefined) this.profile.timezone = text(body.timezone) ?? "UTC";
      } else if (method !== "GET") return this.unsupported();
      return ok(this.profile);
    }
    if (route === "/me/roles/teacher" && method === "POST") {
      if (!this.options.roles.includes("teacher")) this.options.roles.push("teacher");
      return ok({}, 204);
    }
    const own = route.match(/^\/me\/(teachers|students)(?:\/([^/]+)(?:\/(.*))?)?$/);
    const notificationRole = route === "/me/notifications" ? url.searchParams.get("role") : null;
    if (
      route === "/me/notifications" &&
      notificationRole !== "teacher" &&
      notificationRole !== "student" &&
      notificationRole !== "adult"
    )
      return problem(422, "validation_error", "Укажите кабинет.");
    const requiredRole =
      route === "/paper-submissions"
        ? "student"
        : notificationRole === "teacher" ||
            notificationRole === "student" ||
            notificationRole === "adult"
          ? notificationRole
          : own
            ? own[1] === "teachers"
              ? "student"
              : "adult"
            : route.startsWith("/me/child-accounts")
              ? "adult"
              : "teacher";
    if (!this.options.roles.includes(requiredRole))
      return problem(403, "forbidden", "Этот кабинет недоступен тестовому аккаунту.");
    if (this.options.scenario === "error" && method === "GET") {
      return problem(503, "unavailable", "Тестовая ошибка загрузки. Нажмите повтор загрузки.");
    }
    if (this.groupCards.length) {
      const group: Schema<"GroupView"> = {
        id: this.groupId,
        teacher_id: this.accountId,
        name: "Пример группы по математике",
        archived: false,
        notes: null,
        total_price: {
          ...price,
          amount: (Number(price.amount) * this.groupCards.length).toFixed(2),
        },
      };
      if (method === "GET") {
        if (route === "/groups") return page([group]);
        if (route === "/groups/" + group.id) return ok(group);
        if (route === "/groups/" + group.id + "/members")
          return page(
            this.groupCards.map((card) => ({ card_id: card.id, name: card.name, price })),
          );
        if (route === "/groups/" + group.id + "/lessons") return page([]);
      }
      if (
        method === "POST" &&
        route === "/works" &&
        Array.isArray(body.group_ids) &&
        body.group_ids.includes(group.id)
      ) {
        const recipients = Array.isArray(body.card_ids) ? body.card_ids : [];
        body = {
          ...body,
          card_ids: [
            ...new Set([
              ...recipients,
              ...this.groupCards.filter((c) => !c.archived).map((c) => c.id),
            ]),
          ],
        };
      }
    }
    const study = this.study.request(
      method,
      url,
      body,
      this.cards.find((card) => card.account_id === this.accountId)?.id,
    );
    if (study) return study;
    if (route === "/me/notifications" && method === "GET") return ok([]);
    if (route === "/me/child-accounts" && method === "GET")
      return ok([...this.children.values()].filter((child) => child.manager_id === this.accountId));
    const childCommand = route.match(
      /^\/me\/child-accounts\/([^/]+)\/(password\/reset|management|transfer)$/,
    );
    if (childCommand) {
      const child = this.children.get(childCommand[1]!);
      if (!child || child.manager_id !== this.accountId)
        return problem(403, "forbidden", "Вы не управляете этим тестовым входом.");
      if (childCommand[2] === "password/reset" && method === "POST")
        return this.childCredentials(child.account_id);
      if (childCommand[2] === "management" && method === "DELETE") {
        child.manager_id = null;
        child.pending_manager_id = null;
        return ok({}, 204);
      }
      if (childCommand[2] === "transfer" && method === "DELETE") {
        child.pending_manager_id = null;
        return ok({}, 204);
      }
      return this.unsupported();
    }
    if (own?.[1] === "students" && own[3]?.startsWith("child-account"))
      return this.childRequest(method, own[2]!, own[3], body);
    if (own) return this.ownRequest(method, own[1]!, own[2], own[3] ?? "", url);
    if (route === "/me/teaching-settings") {
      if (method === "PATCH") this.settings = { ...this.settings, ...body };
      else if (method !== "GET") return this.unsupported();
      return ok(this.settings);
    }
    if (route === "/students/cards") {
      if (method === "GET") return page(this.cards);
      if (method === "POST") {
        const name = text(body.name)?.trim();
        if (!name) return problem(422, "validation_error", "Укажите имя ученика.");
        const card: Card = {
          id: randomUUID(),
          name,
          notes: text(body.notes),
          account_id: null,
          archived: false,
        };
        this.cards.push(card);
        return ok(card, 201);
      }
    }
    const cardRoute = route.match(/^\/students\/cards\/([^/]+)(?:\/(.*))?$/);
    if (cardRoute) return this.cardRequest(method, cardRoute[1]!, cardRoute[2] ?? "", body);
    if (route === "/lessons") {
      if (method === "GET") return page(this.filteredLessons(url));
      if (method === "POST") {
        const participants = Array.isArray(body.participants) ? (body.participants as Body[]) : [];
        if (
          !Number.isFinite(Date.parse(String(body.starts_at))) ||
          !Number.isFinite(Number(body.duration_minutes)) ||
          Number(body.duration_minutes) <= 0 ||
          !participants.length ||
          participants.some((item) => !this.cards.some((card) => card.id === item.card_id))
        ) {
          return problem(
            422,
            "validation_error",
            "Для просмотра создайте индивидуальное занятие с существующим учеником и корректным временем.",
          );
        }
        const lesson = this.makeLesson(body);
        this.lessons.push(lesson);
        return ok(lesson, 201);
      }
    }
    if (method === "GET" && route === "/lessons/needs-completion")
      return {
        status: 200,
        body: {
          items: this.filteredLessons(url).filter(
            (lesson) =>
              !lesson.cancelled &&
              lesson.outcome === "unrecorded" &&
              Date.parse(lesson.starts_at) + lesson.duration_minutes * 60_000 <= Date.now(),
          ),
          next_after: null,
        },
      };
    const lessonRoute = route.match(/^\/lessons\/([^/]+)(?:\/(.*))?$/);
    if (lessonRoute)
      return this.lessonRequest(method, lessonRoute[1]!, lessonRoute[2] ?? "", body, url);
    if (route === "/me/calendar-blocks" && method === "GET") return ok(this.blocks);
    if (route === "/me/calendar-blocks" && method === "POST") {
      const start = new Date(String(body.local_start));
      if (!Number.isFinite(start.getTime()))
        return problem(422, "validation_error", "Проверьте время.");
      const block = {
        id: randomUUID(),
        starts_at: zonedToUtc(
          String(body.local_start).slice(0, 10),
          String(body.local_start).slice(11, 16),
          this.profile.timezone,
        ),
        timezone: this.profile.timezone,
        duration_minutes: Number(body.duration_minutes),
      };
      this.blocks.push(block);
      return ok(block, 201);
    }
    const blockId = route.match(/^\/me\/calendar-blocks\/([^/]+)$/)?.[1];
    if (blockId && method === "DELETE") {
      if (!this.blocks.some((block) => block.id === blockId)) return this.notFound();
      this.blocks = this.blocks.filter((block) => block.id !== blockId);
      return ok({}, 204);
    }
    if (method === "GET" && route === "/lesson-payment-months") return ok([]);
    if (method === "GET" && route === "/lesson-receivables/count") return ok({ count: 0 });
    // Эти существующие экраны можно осмотреть в пустом состоянии. Запись здесь не имитируется.
    if (
      method === "GET" &&
      [
        "/groups",
        "/assignment-collections",
        "/assignment-questions",
        "/lesson-receivables",
        "/lesson-payment-history",
        "/availability",
        "/bookings",
      ].includes(route)
    )
      return page([]);
    return this.unsupported();
  }

  private filteredLessons(url: URL) {
    const from = Date.parse(url.searchParams.get("from") ?? "2000-01-01");
    const to = Date.parse(url.searchParams.get("to") ?? "2100-01-01");
    return this.lessons
      .filter((lesson) => Date.parse(lesson.starts_at) >= from && Date.parse(lesson.starts_at) < to)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }

  private childCredentials(childId: string): Reply {
    return ok({ account_id: childId, login: childId, password: `preview-${randomUUID()}` });
  }

  private childRequest(method: string, cardId: string, rest: string, body: Body): Reply {
    const card = this.cards.find((item) => item.id === cardId && this.adultCards.has(item.id));
    if (!card) return problem(404, "not_found", "Тестовая карточка недоступна.");
    const child = card.account_id ? this.children.get(card.account_id) : undefined;
    if (rest === "child-account" && method === "GET")
      return ok({
        can_create: !card.archived && !card.account_id,
        management: child ?? null,
        transfer_targets:
          child?.manager_id === this.accountId
            ? [
                {
                  account_id: "preview-other-adult",
                  display_name: "Второй взрослый (тестовый профиль)",
                },
              ]
            : [],
      });
    if (rest === "child-account" && method === "POST" && !card.account_id && !card.archived) {
      const childId = randomUUID();
      card.account_id = childId;
      this.children.set(childId, {
        account_id: childId,
        manager_id: this.accountId,
        pending_manager_id: null,
      });
      return { ...this.childCredentials(childId), status: 201 };
    }
    if (
      rest === "child-account/transfer" &&
      method === "POST" &&
      child?.manager_id === this.accountId &&
      body.target_id === "preview-other-adult"
    ) {
      child.pending_manager_id = String(body.target_id);
      return ok({}, 204);
    }
    return problem(
      409,
      "preview_state_conflict",
      "Это действие недоступно в текущем состоянии тестового входа.",
    );
  }

  private ownRequest(
    method: string,
    kind: string,
    id: string | undefined,
    rest: string,
    url: URL,
  ): Reply {
    // Отдельные учебные связи, без приватных заметок преподавателя и чужих карточек.
    const linked = this.cards.filter((card) =>
      kind === "students" ? this.adultCards.has(card.id) : card.account_id === this.accountId,
    );
    const card = linked.find((item) => item.id === id);
    if (method === "DELETE" && rest === "connection") {
      if (!card) return this.notFound();
      if (kind === "students") this.adultCards.delete(card.id);
      else card.account_id = null;
      this.responsibilities.delete(card.id);
      return ok({}, 204);
    }
    if (method !== "GET") return this.unsupported();
    if (!id)
      return page(
        linked.map((card) => ({
          card_id: card.id,
          teacher_name: "Анна (тестовый преподаватель)",
          ...(kind === "students" ? { student_name: card.name } : {}),
          archived: card.archived,
          can_manage_schedule:
            !card.archived &&
            (this.responsibilities.get(card.id) ?? card.account_id) === this.accountId &&
            (kind === "teachers" || card.account_id !== this.accountId),
        })),
      );
    if (!card || !id) return this.notFound();
    if (rest === "groups") return page([]);
    if (rest === "profiles")
      return page(
        (this.profiles.get(id) ?? []).map(
          ({ id, subject, level, goal, duration, description, price }) => ({
            id,
            subject,
            level,
            goal,
            duration,
            description,
            price,
          }),
        ),
      );
    if (rest === "lessons")
      return page(this.filteredLessons(url).flatMap((lesson) => this.ownLesson(lesson, id) ?? []));
    const lessonId = rest.match(/^lessons\/([^/]+)$/)?.[1];
    if (lessonId) {
      const lesson = this.lessons.find((item) => item.id === lessonId);
      const own = lesson && this.ownLesson(lesson, id);
      return own ? ok(own) : this.notFound();
    }
    if (["works", "work-results", "bookings"].includes(rest)) return page([]);
    if (rest === "available-slots") return ok([]);
    if (rest === "availability") return ok({ card_id: id, version: 1, free: [], busy: [] });
    if (/^lessons\/[^/]+\/change-requests$/.test(rest)) return page([]);
    return this.unsupported();
  }

  private ownLesson(lesson: Lesson, cardId: string): OwnLesson | null {
    const participant = lesson.participants.find((item) => item.card_id === cardId);
    if (!participant) return null;
    return {
      id: lesson.id,
      card_id: cardId,
      starts_at: lesson.starts_at,
      duration_minutes: lesson.duration_minutes,
      title: lesson.title,
      subject: lesson.subject,
      outcome: lesson.outcome,
      cancelled: lesson.cancelled,
      version: lesson.version,
      group: lesson.group,
      series_id: lesson.series_id,
      meeting_url: lesson.cancelled || participant.cancelled ? null : lesson.meeting_url,
      participation_cancelled: participant.cancelled,
      can_reply: false,
      confirmation: participant.confirmation,
    };
  }

  private cardRequest(method: string, id: string, rest: string, body: Body): Reply {
    const card = this.cards.find((item) => item.id === id);
    if (!card) return this.notFound();
    if (method === "GET" && ["availability", "availability/matches"].includes(rest)) return ok([]);
    if (rest === "responsibilities/scheduling") {
      if (method === "PUT") {
        const accountId = text(body.account_id);
        if (
          !accountId ||
          (accountId !== card.account_id &&
            !(accountId === this.accountId && this.adultCards.has(card.id)))
        )
          return problem(422, "invalid_responsibility", "Выберите подключённого участника.");
        this.responsibilities.set(card.id, accountId);
      } else if (method !== "GET") return this.unsupported();
      const accountId = this.responsibilities.get(card.id) ?? card.account_id;
      return ok({
        card_id: card.id,
        account_id: accountId,
        role: accountId ? (accountId === card.account_id ? "student" : "adult") : null,
        category: "scheduling",
      });
    }
    if (!rest) {
      if (method === "PATCH") {
        if (body.name !== undefined) {
          const name = text(body.name)?.trim();
          if (!name) return problem(422, "validation_error", "Укажите имя ученика.");
          card.name = name;
          for (const lesson of this.lessons)
            for (const person of lesson.participants) if (person.card_id === id) person.name = name;
        }
        if (body.notes !== undefined) card.notes = text(body.notes);
      } else if (method === "DELETE") {
        this.cards = this.cards.filter((item) => item.id !== id);
        this.lessons = this.lessons.filter(
          (item) => !item.participants.some((person) => person.card_id === id),
        );
        this.profiles.delete(id);
        this.adultCards.delete(id);
        return ok({}, 204);
      } else if (method !== "GET") return this.unsupported();
      return ok(card);
    }
    if (["archive", "restore"].includes(rest) && method === "POST") {
      card.archived = rest === "archive";
      return ok(card);
    }
    if (rest === "account" && method === "GET") {
      if (!card.account_id) return this.notFound();
      return ok({
        account_id: card.account_id,
        display_name: card.name,
        timezone: this.profile.timezone,
      });
    }
    if (rest === "connection" && method === "DELETE") {
      card.account_id = null;
      return ok({}, 204);
    }
    if (["adults", "adult-invitations"].includes(rest) && method === "GET") return ok([]);
    if (rest === "profiles") {
      if (method === "GET") return page(this.profiles.get(id) ?? []);
      if (method === "POST") {
        const profile = { ...body, id: randomUUID(), card_id: id };
        this.profiles.set(id, [...(this.profiles.get(id) ?? []), profile]);
        return ok(profile, 201);
      }
    }
    const profileId = rest.match(/^profiles\/([^/]+)$/)?.[1];
    if (profileId) {
      const profiles = this.profiles.get(id) ?? [];
      const index = profiles.findIndex((item) => item.id === profileId);
      if (index < 0) return this.notFound();
      if (method === "DELETE") {
        profiles.splice(index, 1);
        return ok({}, 204);
      }
      if (method === "PUT") {
        profiles[index] = { ...body, id: profileId, card_id: id };
        return ok(profiles[index]);
      }
    }
    return this.unsupported();
  }

  private lessonRequest(method: string, id: string, rest: string, body: Body, url: URL): Reply {
    const lesson = this.lessons.find((item) => item.id === id);
    if (!lesson) return this.notFound();
    if (method === "GET") {
      if (!rest) return ok(lesson);
      if (rest === "assignment-recipients")
        return ok(
          lesson.participants.map((part) => ({
            card_id: part.card_id,
            name: part.name,
            eligible: this.cards.some((card) => card.id === part.card_id && !card.archived),
          })),
        );
      if (rest === "change-requests") return page([]);
      if (rest === "history")
        return page([
          {
            lesson: { ...lesson, starts_at: this.originalTimes.get(id) ?? lesson.starts_at },
            kind: "created",
            happened_at: lesson.starts_at,
          },
        ]);
      return this.unsupported();
    }
    if (!(
      (!rest && ["PATCH", "DELETE"].includes(method)) ||
      (rest === "meeting-link" && method === "PUT") ||
      (["cancellation", "completion"].includes(rest) && method === "POST")
    ))
      return this.unsupported();
    if (
      Number(body.expected_version ?? url.searchParams.get("expected_version")) !== lesson.version
    )
      return problem(409, "version_conflict", "Данные изменились. Обновите занятие.");
    if (method === "DELETE") {
      this.lessons = this.lessons.filter((item) => item.id !== id);
      return ok({}, 204);
    }
    if (method === "PATCH") {
      if (body.title !== undefined) lesson.title = text(body.title);
      if (body.private_notes !== undefined) lesson.private_notes = text(body.private_notes);
      if (body.starts_at !== undefined) {
        if (!Number.isFinite(Date.parse(String(body.starts_at))))
          return problem(422, "validation_error", "Проверьте время.");
        if (!this.originalTimes.has(id)) this.originalTimes.set(id, lesson.starts_at);
        lesson.starts_at = String(body.starts_at);
      }
      if (body.duration_minutes !== undefined)
        lesson.duration_minutes = Number(body.duration_minutes);
    }
    if (rest === "cancellation") {
      lesson.cancelled = body.cancelled === true;
      lesson.cancellation_reason = text(body.reason);
    }
    if (rest === "completion") {
      lesson.outcome = body.outcome === "held" ? "held" : "not_held";
      lesson.completion_notes = text(body.notes);
      for (const item of Array.isArray(body.attendance) ? (body.attendance as Body[]) : []) {
        const person = lesson.participants.find((part) => part.card_id === item.card_id);
        if (person) person.attendance = String(item.attendance);
      }
    }
    if (rest === "meeting-link") lesson.meeting_url = text(body.meeting_url);
    lesson.version++;
    return ok(lesson);
  }

  private unsupported() {
    return problem(
      501,
      "preview_not_supported",
      "Это действие не имитируется в локальном просмотре. Проверьте его на настоящем backend.",
    );
  }
  private notFound() {
    return problem(404, "not_found", "Тестовый объект не найден.");
  }
}
