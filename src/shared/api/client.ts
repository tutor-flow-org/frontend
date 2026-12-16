import { LocalTimeError } from "../dates/local-time-error";
import createClient from "openapi-fetch";
import type { paths } from "./contract.gen";
/** Единый HTTP-клиент: cookie-сессия, CSRF и Problem Details. */
export const API_BASE = "/api/v1";

const FALLBACK_SERVER = "Сервис временно недоступен. Попробуйте позже.";
const FALLBACK_REQUEST = "Не удалось выполнить запрос.";
const FALLBACK_NETWORK = "Не удалось связаться с TutorFlow. Попробуйте ещё раз.";
const CONTEXT_RESET_CODES = new Set(["authentication_required", "csrf_invalid"]);
const PUBLIC_POST_PATHS = new Set([
  "/auth/login",
  "/auth/password-resets",
  "/auth/password-resets/complete",
  "/auth/registrations",
  "/auth/registrations/complete",
  ...["student-invitations", "adult-invitations"].flatMap((kind) =>
    ["preview", "registrations", "registrations/complete"].map((action) => `/${kind}/${action}`),
  ),
]);

export type FieldError = { field: string; code: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldError[];
  readonly retryAfter: number | null;
  readonly requestId: string | null;

  constructor(
    status: number,
    code: string,
    message?: string,
    fields: FieldError[] = [],
    retryAfter: number | null = null,
    requestId: string | null = null,
  ) {
    super(message ?? (status >= 500 ? FALLBACK_SERVER : FALLBACK_REQUEST));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.retryAfter = retryAfter;
    this.requestId = requestId;
  }
}

type Problem = {
  code?: unknown;
  status?: unknown;
  detail?: unknown;
  errors?: unknown;
  request_id?: unknown;
};

let csrfToken: string | undefined;
let csrfPending: Promise<string> | undefined;
let sessionEpoch = 0;
let sessionInvalid = false;
const responseEpochs = new WeakMap<Response, number>();
const invitationResponses = new WeakSet<Response>();
const contextListeners = new Set<() => void>();

export function apiContextEpoch(): number {
  return sessionEpoch;
}

export function subscribeApiContext(listener: () => void): () => void {
  contextListeners.add(listener);
  return () => contextListeners.delete(listener);
}

export function apiSessionInvalid(): boolean {
  return sessionInvalid;
}

export function clearApiContext(invalid = false): void {
  sessionInvalid = invalid;
  sessionEpoch += 1;
  csrfToken = undefined;
  csrfPending = undefined;
  for (const listener of contextListeners) listener();
}

function fieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== "object" || !("code" in item) || typeof item.code !== "string")
      return [];
    if ("location" in item && Array.isArray(item.location)) {
      const location = item.location.filter(
        (part: unknown) => typeof part === "string" || typeof part === "number",
      );
      return [{ field: location.filter((part) => part !== "body").join("."), code: item.code }];
    }
    return "field" in item && typeof item.field === "string"
      ? [{ field: item.field, code: item.code }]
      : [];
  });
}

async function toApiError(response: Response, epoch: number): Promise<ApiError> {
  const media = response.headers.get("Content-Type")?.split(";", 1)[0]?.trim();
  const retryHeader = response.headers.get("Retry-After");
  const retryAfter = retryHeader !== null && /^\d+$/.test(retryHeader) ? Number(retryHeader) : null;
  const requestId = response.headers.get("X-Request-ID");
  if (media === "application/problem+json") {
    const problem = (await response.json().catch(() => null)) as Problem | null;
    if (problem && typeof problem.code === "string" && problem.status === response.status) {
      if (sessionEpoch === epoch && CONTEXT_RESET_CODES.has(problem.code))
        clearApiContext(problem.code === "authentication_required");
      const message = typeof problem.detail === "string" ? problem.detail : undefined;
      return new ApiError(
        response.status,
        problem.code,
        message,
        fieldErrors(problem.errors),
        retryAfter,
        requestId ?? (typeof problem.request_id === "string" ? problem.request_id : null),
      );
    }
  }
  if (sessionEpoch === epoch && response.status === 401) clearApiContext(true);
  return new ApiError(response.status, "request_failed", undefined, [], retryAfter, requestId);
}

async function ensureCsrf(epoch: number): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfPending) {
    const pending = readResponse(api.GET("/api/v1/auth/csrf")).then(({ csrf_token }) => {
      if (epoch !== sessionEpoch) throw new DOMException("Session changed", "AbortError");
      csrfToken = csrf_token;
      return csrf_token;
    });
    csrfPending = pending;
    const finish = () => {
      if (csrfPending === pending) csrfPending = undefined;
    };
    void pending.then(finish, finish);
  }
  return csrfPending;
}

function isSessionStart(path: string): boolean {
  return path === "/auth/login" || path.endsWith("/registrations/complete");
}

async function send(request: Request): Promise<Response> {
  const epoch = sessionEpoch;
  const path = new URL(request.url).pathname.slice(API_BASE.length);
  // Preview is authorized by its invitation token, not by the cookie session.
  const invitationPreview =
    request.method === "POST" &&
    (path === "/student-invitations/preview" || path === "/adult-invitations/preview");
  if (request.method !== "GET" && !(request.method === "POST" && PUBLIC_POST_PATHS.has(path))) {
    request.headers.set("X-CSRF-Token", await ensureCsrf(epoch));
  }
  request.signal.throwIfAborted();
  if (epoch !== sessionEpoch) throw new DOMException("Session changed", "AbortError");

  let response: Response;
  try {
    response = await globalThis.fetch(request);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "network_failed", FALLBACK_NETWORK);
  }
  request.signal.throwIfAborted();
  if (!invitationPreview && epoch !== sessionEpoch)
    throw new DOMException("Session changed", "AbortError");
  if (!response.ok)
    throw await toApiError(
      response,
      request.method === "POST" && PUBLIC_POST_PATHS.has(path) ? -1 : epoch,
    );
  if (!invitationPreview && epoch !== sessionEpoch)
    throw new DOMException("Session changed", "AbortError");
  if (request.method === "POST" && isSessionStart(path)) {
    const payload: unknown = await response.clone().json();
    if (epoch !== sessionEpoch) throw new DOMException("Session changed", "AbortError");
    clearApiContext();
    if (
      payload &&
      typeof payload === "object" &&
      "csrf_token" in payload &&
      typeof payload.csrf_token === "string"
    )
      csrfToken = payload.csrf_token;
  } else if (path === "/auth/session" && request.method === "DELETE") {
    clearApiContext(true);
  }
  if (invitationPreview) invitationResponses.add(response);
  responseEpochs.set(response, sessionEpoch);
  return response;
}

/** Пути, параметры, команды и ответы проверяются по OpenAPI при сборке. */
export const api = createClient<paths>({
  baseUrl: typeof location === "undefined" ? "http://tutorflow.test" : location.origin,
  credentials: "same-origin",
  headers: { Accept: "application/json, application/problem+json" },
  fetch: send,
});

/** Ошибки HTTP обрабатывает транспорт до разбора успешного ответа. */
type SuccessData<T> = T extends { data: infer D } ? D : never;

export async function readResponse<T extends { response: Response; data?: unknown }>(
  operation: Promise<T>,
): Promise<SuccessData<T>> {
  const output = await operation;
  if (
    !invitationResponses.has(output.response) &&
    responseEpochs.get(output.response) !== sessionEpoch
  )
    throw new DOMException("Session changed", "AbortError");
  if (output.response.ok) return output.data as SuccessData<T>;
  throw await toApiError(output.response, sessionEpoch);
}

export function describeError(error: unknown): string {
  if (error instanceof LocalTimeError) return error.message;
  if (!(error instanceof ApiError)) return FALLBACK_NETWORK;
  return error.requestId && error.status >= 500
    ? `${error.message} Код обращения — ${error.requestId}.`
    : error.message;
}

type Cursor = string | { starts_at: string; id: string };
type Page<T> = { items: T[]; next_after?: Cursor | null; next_cursor?: string | null };
type PageQuery = { limit: number; after_id?: string; after_start?: string; cursor?: string };

/** Тип ответа и обязательные параметры сохраняются в типизированной функции загрузки. */
export async function allPages<T>(
  load: (query: PageQuery) => Promise<Page<T> | T[]>,
  signal?: AbortSignal,
): Promise<T[]> {
  const epoch = sessionEpoch;
  const items: T[] = [];
  let query: PageQuery = { limit: 100 };
  const visited = new Set<string>();
  for (;;) {
    signal?.throwIfAborted();
    if (epoch !== sessionEpoch) throw new DOMException("Session changed", "AbortError");
    const page = await load(query);
    signal?.throwIfAborted();
    if (epoch !== sessionEpoch) throw new DOMException("Session changed", "AbortError");
    if (Array.isArray(page)) return [...items, ...page];
    items.push(...page.items);
    visited.add(JSON.stringify(query));
    if (page.next_after) {
      query =
        typeof page.next_after === "string"
          ? { limit: 100, after_id: page.next_after }
          : { limit: 100, after_start: page.next_after.starts_at, after_id: page.next_after.id };
    } else if (page.next_cursor) query = { limit: 100, cursor: page.next_cursor };
    else return items;
    if (visited.has(JSON.stringify(query))) throw new ApiError(502, "invalid_cursor");
  }
}
