import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";

const CSRF_COOKIE_NAME = "testron.csrf";
const CSRF_HEADER_NAME = "X-CSRF-Token";
const CSRF_ERROR = "Your session expired. Refresh the page and try again.";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function newSecret() {
  return randomBytes(32).toString("base64url");
}

/**
 * `res.cookie` appends, so a rotation after `csrfCookie` would queue two values
 * for the same cookie. Drop the earlier one so only the live secret is sent.
 */
function dropPendingCsrfCookie(res: Response) {
  const pending = res.getHeader("Set-Cookie");
  const queued = Array.isArray(pending) ? pending : typeof pending === "string" ? [pending] : [];
  const kept = queued.filter((cookie) => !String(cookie).startsWith(`${CSRF_COOKIE_NAME}=`));
  if (kept.length === queued.length) {
    return;
  }
  if (kept.length === 0) {
    res.removeHeader("Set-Cookie");
    return;
  }
  res.setHeader("Set-Cookie", kept);
}

function sendCsrfCookie(req: Request, res: Response, secret: string) {
  dropPendingCsrfCookie(res);
  res.cookie(CSRF_COOKIE_NAME, secret, {
    httpOnly: false,
    sameSite: "lax",
    secure: req.session.cookie.secure === true,
    maxAge: req.session.cookie.originalMaxAge ?? undefined,
  });
}

function secretsMatch(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

/** Issues a fresh secret and cookie. Call after `req.session.regenerate` and before `save`. */
export function rotateCsrfSecret(req: Request, res: Response) {
  req.session.csrfSecret = newSecret();
  sendCsrfCookie(req, res, req.session.csrfSecret);
}

/**
 * Keeps a session-bound CSRF secret and mirrors it into a cookie the web app can read.
 * The UI and API share one origin, so only same-origin script can read the cookie back.
 */
export const csrfCookie: RequestHandler = (req, res, next) => {
  if (!req.session.csrfSecret) {
    req.session.csrfSecret = newSecret();
  }
  sendCsrfCookie(req, res, req.session.csrfSecret);
  next();
};

export const requireCsrf: RequestHandler = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const secret = req.session.csrfSecret;
  if (!secret || !secretsMatch(req.get(CSRF_HEADER_NAME) ?? "", secret)) {
    res.status(403).json({ error: CSRF_ERROR });
    return;
  }

  next();
};
