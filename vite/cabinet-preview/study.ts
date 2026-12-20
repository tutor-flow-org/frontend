import { createHash, randomUUID } from "node:crypto";
import type { Reply } from "./session.ts";
import type { Schema } from "../../src/shared/api/schema";
import type {
  Assignment,
  MaterialFile,
  AssignmentInput,
} from "../../src/features/assignments/api/assignments";
import type {
  InteractiveTest,
  QuestionView,
  QuestionSpec,
} from "../../src/features/assignments/api/interactive-tests";
import type {
  TeacherWork,
  TestAttempt,
  TestReviewInput,
} from "../../src/features/assignments/api/works";

type Body = Record<string, unknown>;
type Review = Schema<"TestReviewView">;
type Item = {
  id: string;
  paper: boolean;
  test?: InteractiveTest;
  material?: Schema<"MaterialView">;
  attempt?: TestAttempt;
  pages?: string[];
  review?: Review;
  result?: Schema<"PublishedTestResult">;
};
type Work = TeacherWork & { items: Item[]; files: MaterialFile[]; archived: boolean };
const ok = (body: unknown, status = 200): Reply => ({ body: structuredClone(body), status });
const page = (items: unknown[]) => ok({ items, next_after: null });
const problem = (code = "work_conflict", status = 409) => ok({ status, code }, status);
const now = () => new Date().toISOString();
const example1 =
  "Решите уравнение 3x + 6 = 21.\nОбъясните, почему при переносе слагаемого меняется знак.";
const example2 = "Найдите 20% от 150.\nОбъясните, как вычислить процент от числа.";
function sample(title: string, text: string): Assignment {
  return {
    id: randomUUID(),
    title: "Пример: " + title,
    text,
    description: null,
    files: [],
    tags: [],
    collection_ids: [],
    links: [],
  };
}
function prepare(input: Schema<"PreparationInput">, materials: Assignment[]) {
  const question = (
    text: string,
    source: string,
    topic: string,
    answer_key: string | null,
    criteria: string,
  ): QuestionView => ({
    id: randomUUID(),
    text,
    source: "Демо-агент " + source,
    topic,
    answer_key,
    criteria,
    ready: true,
    links: [],
    file_ids: [],
    answer_type: answer_key ? "short" : "free",
    options: [],
    correct_indices: [],
    points: answer_key ? 1 : 2,
    private_note: null,
    explanation: null,
  });
  if (input.mode === "replace") {
    const old = input.original;
    const percent = old?.topic === "Проценты";
    const repeat = old?.text?.includes("Найдите");
    return [
      question(
        percent
          ? repeat
            ? "Вычислите 10% от 80."
            : "Найдите 25% от 80."
          : repeat
            ? "Решите 4x = 16."
            : "Найдите x, если 2x = 14.",
        old?.source?.replace(/^Демо-агент /, "") || "Замена",
        old?.topic || "Уравнения",
        percent ? (repeat ? "8" : "20") : repeat ? "4" : "7",
        "1 балл за точный ответ.",
      ),
    ];
  }
  return materials
    .filter((m) => input.assignment_ids.includes(m.id))
    .flatMap((m) => {
      const percent = m.text === example2;
      const topic = percent ? "Проценты" : m.text === example1 ? "Уравнения" : m.title;
      const source =
        m.title + (m.files.length ? ", " + m.files.map((f) => f.filename).join(", ") : "");
      if (input.mode === "extract" && m.text.trim()) {
        return m.text
          .split(/\n+/)
          .filter(Boolean)
          .slice(0, 10)
          .map((text, index) => {
            const key = index === 0 ? (percent ? "30" : m.text === example1 ? "5" : null) : null;
            return question(
              text,
              source,
              topic,
              key,
              key ? "1 балл за точный ответ." : "1 балл за верный ход решения, 1 за обоснование.",
            );
          });
      }
      return [
        question(
          percent ? "Найдите 15% от 200." : "Решите уравнение 2x + 3 = 15.",
          source,
          topic,
          percent ? "30" : "6",
          "1 балл за число.",
        ),
        question(
          percent
            ? "Докажите, что 15% от 200 равны 30% от 100."
            : "Объясните порядок действий и проверьте ответ подстановкой.",
          source,
          topic,
          null,
          "1 балл за объяснение, 1 за проверку.",
        ),
      ];
    });
}
function preview(test: InteractiveTest) {
  const { id, title, shuffle, time_limit_seconds } = test;
  return {
    id,
    title,
    shuffle,
    time_limit_seconds,
    items: test.items.map(({ id, text, options, links, file_ids, answer_type }) => ({
      id,
      text,
      options,
      links,
      file_ids,
      answer_type,
    })),
  };
}
function normalizedAnswer(input: string) {
  const text = input.trim().replace(/\s+/gu, " ").toLowerCase();
  return /^[+−-]?[0-9]+(?:[.,][0-9]+)?$/.test(text)
    ? text.replace(",", ".").replace("−", "-")
    : text;
}
function automatic(item: Item) {
  const scores: Record<string, number> = {};
  if (!item.paper)
    for (const q of item.test?.items ?? []) {
      const answer = item.attempt?.answers[q.id];
      if (q.correct_indices.length)
        scores[q.id] =
          Array.isArray(answer) &&
          answer.length === q.correct_indices.length &&
          answer.every((i) => q.correct_indices.includes(i))
            ? q.points
            : 0;
      if (q.answer_type === "short" && q.answer_key)
        scores[q.id] =
          typeof answer === "string" &&
          !!answer.trim() &&
          q.answer_key
            .split(/\r?\n/)
            .some((line) => normalizedAnswer(answer) === normalizedAnswer(line))
            ? q.points
            : 0;
    }
  return scores;
}
function review(item: Item, input: TestReviewInput) {
  const test = item.test;
  if (!test || !item.attempt?.submitted_at || input.revision !== (item.review?.revision ?? 0))
    return problem();
  const revision = input.revision + 1;
  const { manual_points, comment = null, topics = {}, comments = {} } = input;
  const points = { ...automatic(item), ...manual_points };
  const keys: Schema<"PublishedTestResult">["keys"] = {};
  for (const q of test.items) {
    if (points[q.id] === undefined && !item.paper && item.attempt.answers[q.id] === undefined)
      points[q.id] = 0;
    const value = points[q.id];
    if (
      input.publish &&
      (value === undefined || !Number.isInteger(value) || value < 0 || value > q.points)
    )
      return problem("work_review_incomplete", 422);
    keys[q.id] = {
      correct_indices: q.correct_indices,
      answer_key: q.answer_key,
      explanation: q.explanation,
      comment: comments[q.id] ?? null,
    };
  }
  const published = input.publish
    ? {
        title: test.title,
        points: Object.values(points).reduce((a, b) => a + b, 0),
        maximum_points: test.items.reduce((a, b) => a + b.points, 0),
        published_at: now(),
        comment,
      }
    : (item.review?.published ?? null);
  if (input.publish && published) item.result = { ...published, question_points: points, keys };
  item.review = {
    revision,
    manual_points,
    comment,
    topics,
    comments,
    published,
    has_unpublished_changes: !input.publish,
    published_topics: input.publish ? topics : (item.review?.published_topics ?? {}),
    published_points: item.result?.question_points ?? {},
  };
  return ok(item.review);
}
function summary(work: Work, includeQuestions = false): TeacherWork {
  const {
    id,
    batch_id,
    card_id,
    lesson_id,
    title,
    created_at,
    opens_at,
    due_at,
    allow_late,
    cancelled_at,
  } = work;
  return {
    id,
    batch_id,
    card_id,
    lesson_id,
    title,
    created_at,
    opens_at,
    due_at,
    allow_late,
    cancelled_at,
    progress: work.items.flatMap((item) =>
      item.test
        ? [
            {
              title: item.test.title,
              item_id: item.id,
              paper: item.paper,
              started: !!item.attempt,
              has_unpublished_changes: item.review?.has_unpublished_changes ?? false,
              submitted_at: item.attempt?.submitted_at ?? null,
              published_at: item.result?.published_at ?? null,
              questions:
                includeQuestions && item.result
                  ? item.test.items
                      .map((q, i) => ({
                        id: q.id,
                        number: (item.attempt?.question_order.indexOf(q.id) ?? i) + 1,
                        topic: item.review?.published_topics[q.id] || q.topic || "Без темы",
                        points: item.result!.question_points[q.id] ?? 0,
                        maximum: q.points,
                      }))
                      .sort((a, b) => a.number - b.number)
                  : [],
            },
          ]
        : [],
    ),
  };
}
function student(work: Work, detail = false) {
  const {
    id,
    card_id,
    lesson_id,
    title,
    created_at,
    opens_at,
    due_at,
    allow_late,
    cancelled_at,
    archived,
  } = work;
  const visible = Date.parse(opens_at) <= Date.now();
  const items = visible ? work.items : [];
  const next = items
    .filter((item) => item.test && !item.attempt?.submitted_at)
    .sort((a, b) => Number(!!b.attempt) - Number(!!a.attempt))[0];
  const latest = items
    .flatMap(({ id, result }) =>
      result
        ? [
            {
              item_id: id,
              title: result.title,
              points: result.points,
              maximum_points: result.maximum_points,
              comment: result.comment,
              published_at: result.published_at,
            },
          ]
        : [],
    )
    .sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
  return {
    id,
    card_id,
    lesson_id,
    title,
    created_at,
    opens_at,
    due_at,
    allow_late,
    cancelled_at,
    archived,
    content_visible: visible,
    tests_submitted: items.filter((i) => i.attempt?.submitted_at).length,
    tests_published: items.filter((i) => i.result).length,
    next_test: next?.test
      ? {
          item_id: next.id,
          started: !!next.attempt,
          total: next.test.items.length,
          answered: Object.keys(next.attempt?.answers ?? {}).length,
        }
      : null,
    latest_result: latest ?? null,
    ...(detail && visible
      ? {
          files: work.files,
          items: work.items.map((i) => ({
            id: i.id,
            paper: i.paper,
            paper_version: i.paper ? i.test?.content_version : null,
            test: i.test ? preview(i.test) : null,
            material: i.material,
            attempt: i.attempt,
            attempt_available: true,
            result: i.result ?? null,
          })),
        }
      : { items: null, files: [] }),
  };
}
function teacher(work: Work) {
  return {
    ...work,
    items: work.items.map((i) => ({
      id: i.id,
      paper: i.paper,
      test: i.test,
      material: i.material,
      review: i.review,
      submission: i.attempt?.submitted_at
        ? {
            question_order: i.attempt.question_order,
            answers: i.attempt.answers,
            submitted_at: i.attempt.submitted_at,
            automatic_points: automatic(i),
          }
        : null,
    })),
  };
}
function attempt(work: Work, item: Item, body: Body, action?: string, question?: string) {
  const test = item.test;
  if (!test || item.paper !== Array.isArray(body.pages)) return problem();
  if (item.attempt?.submitted_at) return ok(item.attempt);
  if (
    work.cancelled_at ||
    work.archived ||
    Date.parse(work.opens_at) > Date.now() ||
    (!work.allow_late && work.due_at && Date.parse(work.due_at) <= Date.now())
  )
    return problem("work_not_open", 403);
  if (!item.attempt) {
    const order = test.items.map((q) => q.id);
    if (test.shuffle && !item.paper) order.reverse();
    item.attempt = {
      answers: {},
      question_order: order,
      revision: 1,
      observed_at: now(),
      submitted_at: null,
      expires_at:
        !item.paper && test.time_limit_seconds
          ? new Date(Date.now() + test.time_limit_seconds * 1000).toISOString()
          : null,
    };
  }
  const current = item.attempt;
  if (action && current.revision !== body.revision) return problem();
  if (action === "answers" && question) {
    if (body.answer === null) delete current.answers[question];
    else current.answers[question] = body.answer as string | number[];
    current.revision++;
  }
  if (item.paper || action === "submit") {
    if (item.paper) item.pages = body.pages as string[];
    current.submitted_at = now();
    current.revision++;
  }
  current.observed_at = now();
  return ok(current);
}

export class StudyPreview {
  private materials: Assignment[];
  private tests: InteractiveTest[] = [];
  private works: Work[] = [];
  private files = new Map<string, { meta: MaterialFile; bytes: Buffer }>();
  constructor(empty = false) {
    this.materials = empty
      ? []
      : [sample("Линейные уравнения", example1), sample("Проценты", example2)];
  }
  private file(id: string): Reply {
    const file = this.files.get(id);
    return file
      ? { status: 200, body: file.bytes, mediaType: file.meta.media_type }
      : problem("assignment_file_not_found", 404);
  }
  private assign(body: Schema<"WorkInput">) {
    const batch_id = randomUUID();
    const items: Item[] = [];
    const files: MaterialFile[] = [];
    for (const entry of body.items) {
      const test = this.tests.find((t) => t.id === entry.test_id);
      const m = this.materials.find((t) => t.id === entry.assignment_id);
      if (test?.ready && (!entry.test_version || entry.test_version === test.content_version)) {
        for (const id of new Set(test.items.flatMap((q) => q.file_ids))) {
          const file = this.files.get(id);
          if (file) files.push(file.meta);
        }
        items.push({ id: randomUUID(), paper: !!entry.paper, test: structuredClone(test) });
      } else if (m) {
        files.push(...m.files);
        items.push({
          id: randomUUID(),
          paper: false,
          material: {
            title: m.title,
            description: m.description,
            text: m.text,
            links: m.links,
            file_ids: m.files.map((f) => f.id),
          },
        });
      } else return problem("assignment_test_version_conflict");
    }
    const created = (body.card_ids ?? []).map((card_id) => ({
      id: randomUUID(),
      card_id,
      batch_id,
      archived: false,
      cancelled_at: null,
      title: body.title || items[0]?.test?.title || "Учебная работа",
      created_at: now(),
      opens_at: body.opens_at || now(),
      due_at: body.due_at ?? null,
      lesson_id: body.lesson_id ?? null,
      allow_late: !!body.allow_late,
      items: structuredClone(items),
      files,
    }));
    this.works.unshift(...created);
    return ok(
      { batch_id, works: created.map((w) => summary(w)), item_ids: items.map((i) => i.id) },
      201,
    );
  }
  request(method: string, url: URL, body: Body, studentCard?: string): Reply | undefined {
    const path = url.pathname;
    const [base, id, action, itemId, cmd] = path.slice(1).split("/");
    const search = (s: string) =>
      s.toLowerCase().includes(url.searchParams.get("q")?.toLowerCase() ?? "");
    if (base === "assignment-files" && method === "POST" && Buffer.isBuffer(body.upload)) {
      const filename = url.searchParams.get("filename") ?? "";
      const meta = {
        id: randomUUID(),
        filename,
        size: body.upload.length,
        media_type: filename.endsWith(".pdf")
          ? "application/pdf"
          : filename.endsWith(".txt")
            ? "text/plain"
            : filename.endsWith(".png")
              ? "image/png"
              : "image/jpeg",
      };
      this.files.set(meta.id, { meta, bytes: body.upload });
      return ok(meta, 201);
    }
    if (base === "assignments") {
      const current = this.materials.find((m) => m.id === id);
      if (action === "files" && itemId && current?.files.some((f) => f.id === itemId))
        return { status: 200, body: this.files.get(itemId)?.bytes };
      if (method === "GET")
        return id ? ok(current) : page(this.materials.filter((m) => search(m.title)));
      if (method === "DELETE") {
        this.materials = this.materials.filter((m) => m !== current);
        return ok(null, 204);
      }
      const { title, description, text, links, tags, collection_ids, file_ids } =
        body as AssignmentInput;
      const material = {
        id: id ?? randomUUID(),
        title: title || text.slice(0, 60) || "Материал",
        description,
        text,
        links,
        tags,
        collection_ids,
        files: file_ids.map((f) => this.files.get(f)!.meta),
      };
      if (current) Object.assign(current, material);
      else this.materials.unshift(material);
      return ok(material);
    }
    if (path === "/assignment-agent/prepare")
      return ok(prepare(body as Schema<"PreparationInput">, this.materials));
    if (base === "assignment-tests") {
      const current = this.tests.find((t) => t.id === id);
      if (action === "files" && itemId && current?.items.some((q) => q.file_ids.includes(itemId)))
        return this.file(itemId);
      if (
        action === "preview" &&
        url.searchParams.has("test_version") &&
        url.searchParams.get("test_version") !== current?.content_version
      )
        return problem("assignment_test_version_conflict");
      if (method === "GET")
        return current
          ? ok(action === "preview" ? preview(current) : current)
          : page(this.tests.filter((t) => search(t.title)));
      if (method === "DELETE") {
        this.tests = this.tests.filter((t) => t !== current);
        return ok(null, 204);
      }
      if (action === "copy" && current) {
        const copy = {
          ...structuredClone(current),
          id: randomUUID(),
          title: current.title + " (копия)",
        };
        this.tests.unshift(copy);
        return ok(copy);
      }
      if (action) return;
      const items = (body.items as { item_id?: string; question: QuestionSpec }[]).map(
        ({ item_id, question }) => ({
          ...question,
          id: item_id ?? randomUUID(),
          ready:
            !!(question.text.trim() || question.file_ids.length || question.links.length) &&
            (!["single", "multiple"].includes(question.answer_type) ||
              question.correct_indices.length > 0),
        }),
      );
      const test: InteractiveTest = {
        id: id ?? randomUUID(),
        items,
        ready: !!items.length && items.every((i) => i.ready),
        title: String(body.title || "Тест"),
        time_limit_seconds: body.time_limit_seconds as number | null,
        shuffle: !!body.shuffle,
        content_version: createHash("sha256").update(JSON.stringify(body)).digest("hex"),
      };
      if (current) Object.assign(current, test);
      else this.tests.unshift(test);
      return ok(test);
    }
    for (const work of this.works)
      for (const item of work.items) {
        const a = item.attempt;
        if (a?.expires_at && !a.submitted_at && Date.parse(a.expires_at) <= Date.now())
          a.submitted_at = a.expires_at;
      }
    if (path === "/work-reviews")
      return page(
        this.works
          .filter((w) =>
            w.items.some(
              (i) =>
                i.attempt?.submitted_at &&
                (url.searchParams.get("pending") === "false" ||
                  !i.review?.published ||
                  i.review.has_unpublished_changes),
            ),
          )
          .map((w): Schema<"ReviewQueueWork"> => ({
            ...summary(w),
            teacher_id: "preview-teacher",
            reviews: w.items.flatMap((item) => {
              if (!item.test || !item.attempt?.submitted_at) return [];
              const published = !!item.review?.published && !item.review.has_unpublished_changes;
              if (published && url.searchParams.get("pending") !== "false") return [];
              const points = automatic(item);
              for (const q of item.test.items)
                if (!item.paper && item.attempt.answers[q.id] === undefined) points[q.id] = 0;
              const manual = item.review?.manual_points ?? {};
              const scores = { ...points, ...manual };
              return [
                {
                  item_id: item.id,
                  title: item.test.title,
                  paper: item.paper,
                  submitted_at: item.attempt.submitted_at,
                  published,
                  graded: Object.keys(scores).length,
                  total: item.test.items.length,
                  points: Object.values(scores).reduce((a, b) => a + b, 0),
                  maximum: item.test.items.reduce((a, b) => a + b.points, 0),
                  automatic: Object.keys(points).filter((id) => manual[id] === undefined).length,
                },
              ];
            }),
          })),
      );
    if (base === "works") {
      if (!id && method === "POST") return this.assign(body as Schema<"WorkInput">);
      if (!id)
        return page(
          this.works
            .filter((w) =>
              (["batch_id", "card_id", "lesson_id"] as const).every(
                (k) => !url.searchParams.has(k) || url.searchParams.get(k) === w[k],
              ),
            )
            .map((w) => summary(w, url.searchParams.has("card_id"))),
        );
      const work = this.works.find((w) => w.id === id);
      if (!work) return problem("work_not_found", 404);
      if (!action && method === "GET") return ok(teacher(work));
      const item = work.items.find((i) => i.id === itemId);
      if (cmd === "files" && item) {
        const file = path.split("/").at(-1)!;
        if (
          item.test?.items.some((q) => q.file_ids.includes(file)) ||
          item.material?.file_ids.includes(file)
        )
          return this.file(file);
      }
      if (!item?.attempt?.submitted_at) return;
      if (cmd === "pages") return ok(item.pages ?? []);
      if (cmd === "review" && method === "PUT") return review(item, body as TestReviewInput);
      if (cmd === "suggestions")
        return ok(
          item.test?.items
            .filter(
              (q) =>
                item.paper ||
                (automatic(item)[q.id] === undefined && item.attempt?.answers[q.id] !== undefined),
            )
            .map((q, i) => ({
              question_id: q.id,
              points: Math.max(0, q.points - 1),
              topic: q.topic || "Обоснование решения",
              uncertain: item.paper || i === 0,
              comment: item.paper
                ? "Демо: Сверьте ход решения с оригиналом. Последнюю строку нужно проверить вручную."
                : "Демо: Недостаточно обоснования. Покажите промежуточный шаг и проверку ответа.",
            })),
        );
    }
    if (path === "/paper-submissions" && method === "POST") {
      const work = this.works.find(
        (w) => w.card_id === studentCard && w.id === body.work_id && body.card_id === studentCard,
      );
      const item = work?.items.find((i) => i.id === body.item_id);
      if (
        !work ||
        !item?.paper ||
        !Array.isArray(body.pages) ||
        !body.pages.length ||
        body.pages.length > 12 ||
        !body.pages.every(
          (p) =>
            typeof p === "string" &&
            /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(p),
        )
      )
        return problem("invalid_assignment_file", 422);
      if (item.test?.content_version !== body.paper_version)
        return problem("assignment_test_version_conflict");
      return attempt(work, item, body);
    }
    if (path.startsWith("/me/teachers/") && itemId === "works") {
      if (!studentCard || studentCard !== action) return problem("work_not_found", 404);
      const rows = this.works.filter((w) => w.card_id === studentCard);
      if (!cmd) return page(rows.map((w) => student(w)));
      const work = rows.find((w) => w.id === cmd);
      if (!work) return problem("work_not_found", 404);
      const [, , , , , , kind, item_id, operation, verb, q] = path.split("/");
      if (!kind) return ok(student(work, true));
      const item = work.items.find((i) => i.id === item_id);
      if (item && operation === "test-attempt") return attempt(work, item, body, verb, q);
      if (
        item &&
        operation === "files" &&
        verb &&
        (item.material?.file_ids.includes(verb) ||
          item.test?.items.some((q) => q.file_ids.includes(verb)))
      )
        return this.file(verb);
    }
  }
}
