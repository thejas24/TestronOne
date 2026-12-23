import { createRequire } from "node:module";

/**
 * Express 4 calls each route handler and catches only errors thrown synchronously. An async
 * handler that rejects (a `throw cause` after a catch block, or an unexpected database error) is
 * never passed on, so Node treats it as an unhandled rejection and stops the whole server: one
 * signed-in user could take the API down for everyone.
 *
 * This replaces Express's own per-layer call (express/lib/router/layer.js, unchanged otherwise)
 * so that a returned promise that rejects is forwarded to `next(err)` like a thrown error, and
 * reaches `errorHandler` (a logged 500 with a request id). No new dependency; applied once.
 */
type Next = (err?: unknown) => void;
type LayerProto = {
  handle: (...args: unknown[]) => unknown;
  handle_request: (req: unknown, res: unknown, next: Next) => void;
  handle_error: (error: unknown, req: unknown, res: unknown, next: Next) => void;
  __asyncErrorsInstalled?: boolean;
};

function forwardRejection(result: unknown, next: Next) {
  if (result && typeof (result as Promise<unknown>).then === "function") {
    (result as Promise<unknown>).then(undefined, (err: unknown) => next(err ?? new Error("Route handler rejected")));
  }
}

export function installAsyncRouteErrors() {
  const require = createRequire(import.meta.url);
  const Layer = require("express/lib/router/layer.js") as { prototype: LayerProto };
  const proto = Layer.prototype;
  if (proto.__asyncErrorsInstalled) return;
  proto.__asyncErrorsInstalled = true;

  proto.handle_request = function handle(this: LayerProto, req, res, next) {
    const fn = this.handle;
    if (fn.length > 3) return next();
    try {
      forwardRejection(fn(req, res, next), next);
    } catch (err) {
      next(err);
    }
  };

  proto.handle_error = function handleError(this: LayerProto, error, req, res, next) {
    const fn = this.handle;
    if (fn.length !== 4) return next(error);
    try {
      forwardRejection(fn(error, req, res, next), next);
    } catch (err) {
      next(err);
    }
  };
}

installAsyncRouteErrors();
