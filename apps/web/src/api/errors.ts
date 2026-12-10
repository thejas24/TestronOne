/**
 * Mirrors the backend's actual error shape ({ error, field? }, apps/api/src/lib/http.ts's
 * fieldError + every route's own res.status(...).json({ error })) — not a new contract.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly field?: string;

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.field = field;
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
