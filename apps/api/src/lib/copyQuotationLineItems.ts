import type { PublicUser } from "@testron/shared";
import type { Prisma } from "@prisma/client";
import { canAccessLead, visibleLeadWhere } from "./leadAccess.js";
import { prisma } from "./prisma.js";
import { authorizeMutation, MutationAuthorizationError } from "./mutationAuthorization.js";
import { computeLineTotal, quotationDetailInclude, toQuotationDetail } from "./quotation.js";
import { roundMoney, toMinorBigInt } from "@testron/shared";

export class CopyLineItemsError extends Error {
  field?: string;
  status: number;

  constructor(message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "CopyLineItemsError";
    this.field = options?.field;
    this.status = options?.status ?? 400;
  }
}

export async function listQuotationLineItemSources(
  user: PublicUser,
  activeEntityId: number,
  options: { search?: string; excludeLeadId?: number },
) {
  const search = options.search?.trim();
  const leadWhere: Prisma.LeadWhereInput = {
    ...visibleLeadWhere(user, activeEntityId),
    ...(options.excludeLeadId ? { id: { not: options.excludeLeadId } } : {}),
    ...(search
      ? {
          OR: [
            { customerName: { contains: search } },
            { companyName: { contains: search } },
            { leadNumber: { contains: search } },
          ],
        }
      : {}),
  };

  const rows = await prisma.quotation.findMany({
    where: {
      lead: leadWhere,
      lineItems: { some: {} },
    },
    include: {
      lead: { select: { id: true, customerName: true, companyName: true, ownerId: true, entityId: true } },
      _count: { select: { lineItems: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 25,
  });

  return rows
    .filter((row) => canAccessLead(user, row.lead, activeEntityId))
    .map((row) => ({
      leadId: row.lead.id,
      customerName: row.lead.customerName,
      companyName: row.lead.companyName,
      quotationNumber: row.quotationNumber,
      revision: row.revision,
      lineItemCount: row._count.lineItems,
    }));
}

export async function copyQuotationLineItems(options: {
  targetLeadId: number;
  sourceLeadId: number;
  actor: PublicUser;
  activeEntityId: number;
  replace?: boolean;
}) {
  if (options.targetLeadId === options.sourceLeadId) {
    throw new CopyLineItemsError("Choose a different lead to copy from", { field: "sourceLeadId" });
  }

  const [target, source] = await Promise.all([
    prisma.quotation.findFirst({
      where: { leadId: options.targetLeadId },
      include: { lead: true, lineItems: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.quotation.findFirst({
      where: { leadId: options.sourceLeadId },
      include: { lead: true, lineItems: { orderBy: { sortOrder: "asc" } } },
    }),
  ]);

  if (!target || target.lead.entityId !== options.activeEntityId) {
    throw new CopyLineItemsError("Quotation not found", { status: 404 });
  }
  if (!source || source.lead.entityId !== options.activeEntityId) {
    throw new CopyLineItemsError("Source quotation not found", { field: "sourceLeadId", status: 404 });
  }
  if (!canAccessLead(options.actor, target.lead, options.activeEntityId)) {
    throw new CopyLineItemsError("Forbidden", { status: 403 });
  }
  if (!canAccessLead(options.actor, source.lead, options.activeEntityId)) {
    throw new CopyLineItemsError("Forbidden", { status: 403 });
  }
  if (target.status !== "draft") {
    throw new CopyLineItemsError("Only draft quotations can be edited", { field: "status" });
  }
  if (source.lineItems.length === 0) {
    throw new CopyLineItemsError("Source quotation has no line items", { field: "sourceLeadId" });
  }

  const copied = source.lineItems.map((row) => ({
    description: row.description,
    material: row.material,
    hsnCode: row.hsnCode,
    qty: row.qty,
    unit: row.unit,
    unitPrice: row.unitPrice,
    lineTotal: computeLineTotal(row.qty, row.unitPrice),
  }));

  await prisma
    .$transaction(async (tx) => {
      const authorized = await authorizeMutation(tx, {
          actorId: options.actor.id,
          explicitEntityId: options.activeEntityId,
          requiredModule: "quotations",
        });
      // Re-load both the target and source quotations' leads fresh, inside this transaction —
      // copy-line-items touches two leads, so authorizeLeadTarget's single-lead shape does not
      // fit; re-check both explicitly rather than trusting the pre-transaction `target`/`source`
      // reads above.
      const freshTarget = await tx.quotation.findFirst({
        where: { id: target.id },
        include: { lead: true },
      });
      if (!freshTarget || freshTarget.lead.entityId !== authorized.entityId) {
        throw new MutationAuthorizationError("Quotation not found", 404);
      }
      if (!canAccessLead(authorized.actor, freshTarget.lead, authorized.entityId)) {
        throw new MutationAuthorizationError("Forbidden", 403);
      }
      if (freshTarget.status !== "draft") {
        throw new MutationAuthorizationError("Only draft quotations can be edited", 400, "status");
      }
      const freshSource = await tx.lead.findFirst({
        where: { id: options.sourceLeadId, entityId: authorized.entityId },
      });
      if (!freshSource) {
        throw new MutationAuthorizationError("Source quotation not found", 404, "sourceLeadId");
      }
      if (!canAccessLead(authorized.actor, freshSource, authorized.entityId)) {
        throw new MutationAuthorizationError("Forbidden", 403);
      }

      if (options.replace) {
        await tx.quotationLineItem.deleteMany({ where: { quotationId: target.id } });
      }
      const startOrder = options.replace ? 0 : target.lineItems.length;
      await tx.quotationLineItem.createMany({
        data: copied.map((row, offset) => ({
          quotationId: target.id,
          sortOrder: startOrder + offset,
          ...row,
          unitPriceMinor: toMinorBigInt(row.unitPrice),
          lineTotalMinor: toMinorBigInt(row.lineTotal),
        })),
      });
      const allItems = await tx.quotationLineItem.findMany({
        where: { quotationId: target.id },
        orderBy: { sortOrder: "asc" },
      });
      const subtotal = roundMoney(allItems.reduce((sum, row) => sum + row.lineTotal, 0));
      const grandTotal = roundMoney(subtotal + (target.taxAmount ?? 0));
      await tx.quotation.update({
        where: { id: target.id },
        data: {
          subtotal,
          grandTotal,
          subtotalMinor: toMinorBigInt(subtotal),
          grandTotalMinor: toMinorBigInt(grandTotal),
        },
      });
    })
    .catch((cause) => {
      if (cause instanceof MutationAuthorizationError) {
        throw new CopyLineItemsError(cause.message, { field: cause.field, status: cause.status });
      }
      throw cause;
    });

  const updated = await prisma.quotation.findUniqueOrThrow({
    where: { id: target.id },
    include: quotationDetailInclude(),
  });
  return toQuotationDetail(updated);
}
