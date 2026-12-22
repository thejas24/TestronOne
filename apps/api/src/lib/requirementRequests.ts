import { createHash, randomBytes } from "node:crypto";
import type { LeadRequirementRequest } from "@prisma/client";
import {
  REQUIREMENT_TYPES,
  isRequirementType,
  type RequirementAnswers,
  type RequirementRequestStatus,
  type RequirementRequestView,
  type RequirementType,
} from "@testron/shared";

/** SPEC-0004-ADD-002: customer link lifetime. Staff can reopen to issue a fresh window. */
export const REQUIREMENT_LINK_DAYS = 30;

export function parseRequirementTypes(raw: string | null | undefined): RequirementType[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    const set = new Set(value.filter((v): v is string => typeof v === "string").filter(isRequirementType));
    return REQUIREMENT_TYPES.filter((t) => set.has(t));
  } catch {
    return [];
  }
}

export function serializeRequirementTypes(types: readonly RequirementType[]): string {
  const set = new Set(types);
  return JSON.stringify(REQUIREMENT_TYPES.filter((t) => set.has(t)));
}

export function newRequirementToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashRequirementToken(token) };
}

export function hashRequirementToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function requirementExpiry(from = new Date()): Date {
  return new Date(from.getTime() + REQUIREMENT_LINK_DAYS * 24 * 60 * 60 * 1000);
}

export function effectiveRequestStatus(row: Pick<LeadRequirementRequest, "status" | "expiresAt">, now = new Date()): RequirementRequestStatus {
  if ((row.status === "sent" || row.status === "in_progress") && row.expiresAt.getTime() <= now.getTime()) {
    return "expired";
  }
  return row.status as RequirementRequestStatus;
}

export function answersOf(row: Pick<LeadRequirementRequest, "answers"> | undefined): RequirementAnswers {
  const value = row?.answers;
  return value && typeof value === "object" && !Array.isArray(value) ? (value as RequirementAnswers) : {};
}

export function toRequirementView(row: LeadRequirementRequest | undefined): RequirementRequestView {
  if (!row) {
    return { status: "not_sent", expiresAt: null, firstOpenedAt: null, submittedAt: null, updatedAt: null, answers: {} };
  }
  return {
    status: effectiveRequestStatus(row),
    expiresAt: row.expiresAt.toISOString(),
    firstOpenedAt: row.firstOpenedAt?.toISOString() ?? null,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    answers: answersOf(row),
  };
}
