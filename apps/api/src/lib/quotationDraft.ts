import type { Lead, Prisma, PrismaClient } from "@prisma/client";
import type { EntityCode } from "@testron/shared";
import { isEntityCode } from "@testron/shared";
import { buildQuotationNumber } from "./leadNumber.js";
import { prisma } from "./prisma.js";
import { findSoleQuotationForLead } from "./mutationAuthorization.js";
import {
  entityCodeById,
  quotationDefaultsForEntity,
  quotationDraftSnapshot,
} from "./quotationDefaults.js";

type QuotationDraftClient = Pick<PrismaClient, "quotation"> | Prisma.TransactionClient;

function resolvedIssuingCode(
  lead: Pick<Lead, "id" | "entityId">,
  issuingEntityCode?: EntityCode,
): EntityCode {
  if (issuingEntityCode) {
    return issuingEntityCode;
  }
  if (lead.entityId == null) {
    throw new Error(`Lead ${lead.id} has no entity`);
  }
  return entityCodeById(lead.entityId);
}

/** Empty/legacy rows are treated as the lead's routed entity, not as a switch. */
export function issuingEntityNeedsReseed(
  stored: string,
  next: EntityCode,
  lead: Pick<Lead, "id" | "entityId">,
): boolean {
  const current = isEntityCode(stored) ? stored : resolvedIssuingCode(lead);
  return current !== next;
}

export function quotationEntityReseedData(code: EntityCode) {
  return {
    ...quotationDraftSnapshot(quotationDefaultsForEntity(code), code),
    issuingEntityCode: code,
  };
}

/**
 * Ensure a draft quotation exists when a lead enters Quotation status.
 * Creates a new draft, no-ops if one is already in draft (unless the issuing
 * entity changes, in which case entity-derived fields are re-seeded).
 * Released quotations are left unchanged (createQuotationRevision was removed in CHG-000072).
 */
export async function ensureDraftQuotation(
  lead: Pick<Lead, "id" | "leadNumber" | "entityId">,
  preparedById: number,
  issuingEntityCode?: EntityCode,
  client: QuotationDraftClient = prisma,
) {
  if (!lead.leadNumber) {
    throw new Error(`Lead ${lead.id} has no lead number`);
  }
  if (lead.entityId == null) {
    throw new Error(`Lead ${lead.id} has no entity`);
  }

  const code = resolvedIssuingCode(lead, issuingEntityCode);
  const snapshot = quotationEntityReseedData(code);

  const existing = await findSoleQuotationForLead(client, lead.id);
  if (!existing) {
    return client.quotation.create({
      data: {
        leadId: lead.id,
        quotationNumber: buildQuotationNumber(lead.leadNumber, 1),
        revision: 1,
        status: "draft",
        wizardStep: 0,
        ...snapshot,
        subtotal: 0,
        grandTotal: 0,
        preparedById,
      },
    });
  }

  if (existing.status === "draft") {
    if (issuingEntityNeedsReseed(existing.issuingEntityCode, code, lead)) {
      return client.quotation.update({
        where: { id: existing.id },
        data: snapshot,
      });
    }
    if (existing.issuingEntityCode !== code) {
      return client.quotation.update({
        where: { id: existing.id },
        data: { issuingEntityCode: code },
      });
    }
    return existing;
  }

  return existing;
}

export function storedIssuingEntityCode(
  quotation: { issuingEntityCode: string } | null,
  lead: Lead,
): EntityCode {
  if (quotation && isEntityCode(quotation.issuingEntityCode)) {
    return quotation.issuingEntityCode;
  }
  return resolvedIssuingCode(lead);
}
