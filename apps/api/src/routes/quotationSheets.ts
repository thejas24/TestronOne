import { Router } from "express";
import {
  QUOTATION_HEADING_MODES,
  type PublicUser,
  type QuotationHeadingMode,
} from "@testron/shared";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { getEntityByCode } from "../lib/entity.js";
import { prisma } from "../lib/prisma.js";
import { buildReferenceQuotationPreviewHtml, parsePreviewEntity } from "../lib/previewQuotationSheetHtml.js";
import {
  buildQuotationSheetCatalogPayload,
  loadWizardHeadingModes,
  QuotationWizardLayoutError,
  saveWizardHeadingModes,
} from "../lib/quotationWizardLayout.js";
import { authorizeGlobalMutation, MutationAuthorizationError } from "../lib/mutationAuthorization.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireQuotationLayoutRead } from "../middleware/requireQuotationLayoutRead.js";
import { requireRole } from "../middleware/requireRole.js";

export const quotationSheetsRouter = Router();

quotationSheetsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
);

const updateLayoutSchema = z
  .object({
    headings: z.record(
      z.string(),
      z.enum(QUOTATION_HEADING_MODES as unknown as [QuotationHeadingMode, ...QuotationHeadingMode[]]),
    ),
  })
  .strict();

quotationSheetsRouter.get("/preview", requireModule("quotation_sheets"), async (req, res) => {
  const actor = res.locals.user as PublicUser;
  const entity = parsePreviewEntity(req.query.entity ?? "uae");
  if (!entity) {
    fieldError(res, "entity", "Invalid entity");
    return;
  }

  // Resolve the requested entity code against a fresh DB row, not the boot-time in-memory
  // entity cache (lib/entity.ts) — that cache is only refreshed at boot/migration time and would
  // not reflect a since-made Entity.active change, which this check depends on.
  const cachedEntity = getEntityByCode(entity);
  if (!cachedEntity) {
    fieldError(res, "entity", "Invalid entity");
    return;
  }
  const liveEntity = await prisma.entity.findUnique({
    where: { id: cachedEntity.id },
    select: { active: true },
  });
  if (!liveEntity) {
    fieldError(res, "entity", "Invalid entity");
    return;
  }

  // The quotation_sheets module grant alone does not authorize previewing an arbitrary entity's
  // branding/commercial template — the caller must also hold an entity-access grant for the
  // specific entity requested, checked fresh against the live grant table (this route takes an
  // explicit `entity` query param by design, independent of the caller's session activeEntityId,
  // so it is checked here rather than via requireEntity/activeEntityId). No role, including
  // super_admin, bypasses this: super_admin is granted every entity at creation, so the same
  // fresh grant query authorizes it identically to any other role, with no special-case bypass.
  const grant = await prisma.userEntityAccess.findUnique({
    where: { userId_entityId: { userId: actor.id, entityId: cachedEntity.id } },
  });
  if (!grant) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (!liveEntity.active) {
    // Never silently substitute another entity or fall back — reject outright, matching the
    // P0-002 "no silent redirect" rule for entity-scoped operations.
    res.status(403).json({ error: "This entity is not currently active." });
    return;
  }

  const html = await buildReferenceQuotationPreviewHtml(entity);
  res.type("html").send(html);
});

quotationSheetsRouter.get("/layout", requireQuotationLayoutRead, async (_req, res) => {
  const layout = await loadWizardHeadingModes();
  res.json({ layout });
});

quotationSheetsRouter.get("/", requireModule("quotation_sheets"), async (_req, res) => {
  const layout = await loadWizardHeadingModes();
  res.json(buildQuotationSheetCatalogPayload(layout));
});

quotationSheetsRouter.put(
  "/layout",
  requireModule("quotation_sheets"),
  async (req, res) => {
    const parsed = updateLayoutSchema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      fieldError(res, String(issue?.path[0] ?? "headings"), issue?.message ?? "Invalid input");
      return;
    }

    const actor = res.locals.user as PublicUser;
    try {
      // final-verification-correction item 2: role + module were previously only checked at
      // request entry (by this router's own requireRole and this route's requireModule). This
      // re-checks both fresh, through the transaction, immediately before the write — no entity
      // check, because QuotationWizardLayout is a genuine global singleton with no entity
      // dimension (see CRM_P0_SEC_FINAL_VERIFICATION_REPORT.md item 3's disposition).
      const layout = await prisma.$transaction(async (tx) => {
        await authorizeGlobalMutation(tx, {
          actorId: actor.id,
          allowedRoles: ["admin", "sales", "super_admin"],
          requiredModule: "quotation_sheets",
        });
        return saveWizardHeadingModes(parsed.data.headings, tx);
      });
      res.json({ layout });
    } catch (error) {
      if (error instanceof MutationAuthorizationError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error instanceof QuotationWizardLayoutError) {
        fieldError(res, error.field ?? "headings", error.message, error.status);
        return;
      }
      throw error;
    }
  },
);
