import session from "express-session";
import type { SessionData } from "express-session";
import { prisma } from "./prisma.js";

const PRUNE_INTERVAL_MS = 60 * 60 * 1000;
const FALLBACK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function expiresAtOf(data: SessionData): Date {
  const expires = data.cookie?.expires;
  if (expires) {
    return new Date(expires);
  }
  return new Date(Date.now() + (data.cookie?.maxAge ?? FALLBACK_TTL_MS));
}

export class PrismaSessionStore extends session.Store {
  constructor() {
    super();
    setInterval(() => {
      void this.prune();
    }, PRUNE_INTERVAL_MS).unref();
  }

  private async prune() {
    try {
      await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    } catch {
      // The next tick retries; a failed prune must not take the API down.
    }
  }

  private async read(sid: string): Promise<SessionData | null> {
    const row = await prisma.session.findUnique({ where: { sid } });
    if (!row) {
      return null;
    }
    if (row.expiresAt.getTime() <= Date.now()) {
      await prisma.session.deleteMany({ where: { sid } });
      return null;
    }
    return JSON.parse(row.data) as SessionData;
  }

  get(sid: string, callback: (err: unknown, session?: SessionData | null) => void) {
    this.read(sid)
      .then((data) => callback(null, data))
      .catch((err) => callback(err));
  }

  set(sid: string, data: SessionData, callback?: (err?: unknown) => void) {
    const row = { data: JSON.stringify(data), expiresAt: expiresAtOf(data) };
    prisma.session
      .upsert({ where: { sid }, create: { sid, ...row }, update: row })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  touch(sid: string, data: SessionData, callback?: (err?: unknown) => void) {
    prisma.session
      .updateMany({ where: { sid }, data: { expiresAt: expiresAtOf(data) } })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }

  destroy(sid: string, callback?: (err?: unknown) => void) {
    prisma.session
      .deleteMany({ where: { sid } })
      .then(() => callback?.())
      .catch((err) => callback?.(err));
  }
}
