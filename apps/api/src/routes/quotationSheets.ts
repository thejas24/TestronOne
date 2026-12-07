import { Router } from "express";
import {
  QUOTATION_HEADING_MODES,
  type QuotationHeadingMode,
} from "@testron/shared";
import { z } from "zod";
import { fieldError } from "../lib/http.js";
import { buildReferenceQuotationPreviewHtml, parsePreviewEntity } from "../lib/previewQuotationSheetHtml.js";
import {
  buildQuotationSheetCatalogPayload,
  loadWizardHeadingModes,
  QuotationWizardLayoutError,
  saveWizardHeadingModes,
} from "../lib/quotationWizardLayout.js";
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
  const entity = parsePreviewEntity(req.query.entity ?? "uae");
  if (!entity) {
    fieldError(res, "entity", "Invalid entity");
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

    try {
      const layout = await saveWizardHeadingModes(parsed.data.headings);
      res.json({ layout });
    } catch (error) {
      if (error instanceof QuotationWizardLayoutError) {
        fieldError(res, error.field ?? "headings", error.message, error.status);
        return;
      }
      throw error;
    }
  },
);
