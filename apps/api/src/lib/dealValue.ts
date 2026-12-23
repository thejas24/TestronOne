import { formatDealValue, isDealCurrency, parseDealValue } from "@testron/shared";
import type { DealInput } from "./leadStatus.js";
import { MutationAuthorizationError } from "./mutationAuthorization.js";

/**
 * SPEC-0004-ADD-006: reads `dealValue` / `dealCurrency` from a request body. Returns undefined
 * when no value was sent, null when it was sent empty (clear), else the validated value.
 * Throws a field-level 400 for a bad amount or currency.
 */
export function readDealInput(body: Record<string, unknown>): DealInput | undefined {
  if (!body || !("dealValue" in body)) return undefined;
  const raw = body.dealValue;
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw : raw == null ? "" : null;
  if (text === null) throw new MutationAuthorizationError("Enter the deal value as an amount.", 400, "dealValue");
  if (text.trim() === "") return null;
  const parsed = parseDealValue(text);
  if (!parsed.ok) throw new MutationAuthorizationError(parsed.error, 400, "dealValue");
  if (!isDealCurrency(body.dealCurrency)) throw new MutationAuthorizationError("Choose a currency.", 400, "dealCurrency");
  return { minor: parsed.minor, currency: body.dealCurrency };
}

export function dealText(minor: bigint | null, currency: string | null): string {
  return minor == null || !currency ? "not recorded" : formatDealValue(Number(minor), currency);
}

