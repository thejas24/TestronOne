import type { SessionData } from "express-session";
import { prisma } from "./prisma.js";

function userIdFromSessionData(data: string): number | null {
  try {
    const parsed = JSON.parse(data) as SessionData;
    return typeof parsed.userId === "number" ? parsed.userId : null;
  } catch {
    return null;
  }
}

/** Drop every persisted session for `userId`, optionally keeping one browser tab signed in. */
export async function invalidateUserSessions(userId: number, keepSid?: string): Promise<number> {
  const rows = await prisma.session.findMany({ select: { sid: true, data: true } });
  const sids = rows
    .filter((row) => row.sid !== keepSid && userIdFromSessionData(row.data) === userId)
    .map((row) => row.sid);
  if (sids.length === 0) {
    return 0;
  }
  const result = await prisma.session.deleteMany({ where: { sid: { in: sids } } });
  return result.count;
}
