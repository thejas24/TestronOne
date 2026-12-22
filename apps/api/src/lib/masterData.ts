import type { PrismaClient } from "@prisma/client";

/**
 * DB-B03 — master-data foundation. `seedApprovedRequirementTaxonomy` plants the exact,
 * owner-approved three primary requirement categories and five questionnaire-form mappings —
 * this content is specifically approved, not invented, and must not drift from the master
 * plan's own list. Idempotent (upsert by `code`/`formCode`): safe to call on every
 * initialization without duplicating rows or overwriting a later owner edit to `label`/
 * `sortOrder`/`active`, since it only creates missing rows — it never updates an existing one.
 *
 * Full questionnaire-upload gating workflow is explicitly NOT implemented here (CRM-P4); this
 * only establishes the mapping data that workflow will depend on.
 *
 * DB-B-Corrections §7 — master-data inventory (see CRM_P0_DB_B_CORRECTIONS_REVIEW_RESPONSE_MATRIX.md
 * §7 for the full write-up; this is the short pointer the code itself carries):
 *   - Physically modeled: `MasterList` (generic category/code/label/entityId rows),
 *     `RequirementCategory`/`RequirementSubcategory`/`QuestionnaireMapping` (explicit taxonomy).
 *   - Approved defaults actually seeded: the three requirement categories, two subcategories, and
 *     five questionnaire-form mappings above. Nothing else (no country/currency/industry/
 *     classification/registration-type/addressPurpose/contactRole/lossReason/commercialTerm list)
 *     is seeded — `MasterList` exists as a destination for those, but no owner-approved content
 *     for them exists yet, so none is invented here.
 *   - Requiring owner configuration: every `MasterList` category above, once the owner approves
 *     specific entries for it.
 *   - Mutation services implemented: none for `MasterList` (no create/update/deactivate service
 *     exists yet, only the raw Prisma access the tests above exercise directly) and none for the
 *     requirement taxonomy beyond this idempotent, create-only seed. A deactivation (`active:
 *     false`) preserves the row and any history referencing it; this module does not claim to
 *     preserve referenced history beyond that — a future mutation service must itself continue to
 *     use stable ids, never reuse or renumber one.
 *   - Mutation services deferred: a `MasterList` CRUD service (and its own authorization re-check,
 *     module grant, and Masters UI) — CRM-P-phase, not this foundation phase. An entity-specific
 *     `MasterList` row is treated as a supplementary ADDITION alongside the global row of the same
 *     (category, code), not an override that hides it — both can coexist (see schema comment);
 *     a future consuming UI deciding to prefer the entity-specific one over the global one is
 *     itself a product decision for that later service to make, not assumed here.
 */

type MasterDataClient = Pick<
  PrismaClient,
  "requirementCategory" | "requirementSubcategory" | "questionnaireMapping"
>;

export async function seedApprovedRequirementTaxonomy(tx: MasterDataClient) {
  const categories = {
    new_machinery: await tx.requirementCategory.upsert({
      where: { code: "new_machinery" },
      create: { code: "new_machinery", label: "New Machinery", sortOrder: 1 },
      update: {},
    }),
    spares: await tx.requirementCategory.upsert({
      where: { code: "spares" },
      create: { code: "spares", label: "Spares", sortOrder: 2 },
      update: {},
    }),
    service: await tx.requirementCategory.upsert({
      where: { code: "service" },
      create: { code: "service", label: "Service", sortOrder: 3 },
      update: {},
    }),
  };

  const customMachinery = await tx.requirementSubcategory.upsert({
    where: { categoryId_code: { categoryId: categories.new_machinery.id, code: "custom_machinery" } },
    create: {
      categoryId: categories.new_machinery.id,
      code: "custom_machinery",
      label: "Custom Machinery",
      sortOrder: 1,
    },
    update: {},
  });
  const processDevelopmentRnD = await tx.requirementSubcategory.upsert({
    where: {
      categoryId_code: { categoryId: categories.new_machinery.id, code: "process_development_rd" },
    },
    create: {
      categoryId: categories.new_machinery.id,
      code: "process_development_rd",
      label: "Process Development and R&D",
      sortOrder: 2,
    },
    update: {},
  });

  const mappings: Array<{
    formCode: string;
    title: string;
    categoryId: number;
    subcategoryId?: number;
    sortOrder: number;
  }> = [
    {
      formCode: "TE-QF-001",
      title: "New Machinery and Extrusion Line Requirements",
      categoryId: categories.new_machinery.id,
      sortOrder: 1,
    },
    {
      formCode: "TE-QF-002",
      title: "Twin Screw Extruder Spare Parts Requirements",
      categoryId: categories.spares.id,
      sortOrder: 2,
    },
    {
      formCode: "TE-QF-003",
      title: "Custom Machinery Requirements",
      categoryId: categories.new_machinery.id,
      subcategoryId: customMachinery.id,
      sortOrder: 3,
    },
    {
      formCode: "TE-QF-004",
      title: "Service, Maintenance and Refurbishment Requirements",
      categoryId: categories.service.id,
      sortOrder: 4,
    },
    {
      formCode: "TE-QF-005",
      title: "Process Development and R&D Requirements",
      categoryId: categories.new_machinery.id,
      subcategoryId: processDevelopmentRnD.id,
      sortOrder: 5,
    },
  ];

  for (const mapping of mappings) {
    await tx.questionnaireMapping.upsert({
      where: { formCode: mapping.formCode },
      create: mapping,
      update: {},
    });
  }

  return { categories, customMachinery, processDevelopmentRnD };
}
