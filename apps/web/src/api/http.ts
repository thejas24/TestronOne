import { ApiError } from "./errors";

const CSRF_COOKIE_NAME = "testron.csrf";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Reads the non-httpOnly CSRF cookie the backend's `csrfCookie` middleware sets
 * (apps/api/src/middleware/csrf.ts) and mirrors it as the `X-CSRF-Token` header on every
 * mutating request — the same mechanism the recovered frontend already uses (confirmed in
 * FE-0.1's bundle inspection), not a new one.
 */
export function readCsrfCookie(): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Set only for multipart uploads (document upload) — body must then be a FormData, not JSON. */
  formData?: FormData;
  signal?: AbortSignal;
};

/**
 * Single shared request function every API client module goes through (one place to keep
 * relative URLs, credentials, CSRF and error-shape handling consistent — matches the
 * architecture plan's section 6). Never retries a request itself: callers (TanStack Query)
 * own retry policy, and mutations are configured with retry disabled (see query-client.ts) —
 * this function must not add a second, hidden retry layer on top of that.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (options.formData) {
    body = options.formData;
    // Let the browser set the multipart boundary itself — never set Content-Type by hand here.
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  if (!SAFE_METHODS.has(method)) {
    const csrfToken = readCsrfCookie();
    if (csrfToken) {
      headers[CSRF_HEADER_NAME] = csrfToken;
    }
  }

  const response = await fetch(path, {
    method,
    headers,
    body,
    credentials: "include",
    signal: options.signal,
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const payload = isJson ? await response.json().catch(() => undefined) : undefined;

  if (!response.ok) {
    const message = (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
      ? payload.error
      : response.statusText) || "Request failed";
    const field =
      payload && typeof payload === "object" && "field" in payload && typeof payload.field === "string"
        ? payload.field
        : undefined;
    throw new ApiError(message, response.status, field, payload);
  }

  return payload as T;
}
