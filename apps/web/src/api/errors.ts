/**
 * Mirrors the backend's actual error shape ({ error, field? }, apps/api/src/lib/http.ts's
 * fieldError + every route's own res.status(...).json({ error })) — not a new contract.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly field?: string;
  /** The whole error body, for routes that send more than { error, field } (e.g. review checks). */
  readonly payload?: unknown;

  constructor(message: string, status: number, field?: string, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.field = field;
    this.payload = payload;
  }

  get isAuthRequired() {
    return this.status === 401;
  }

  get isPermissionDenied() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }
}
