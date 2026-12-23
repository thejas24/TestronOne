import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { PrismaClient } from "@prisma/client";
import {
  DEFAULT_CHARGES,
  DEFAULT_RULE_TABLES,
  DEFAULT_TAX_SETTINGS,
  QUOTE_MASTER_KINDS,
  emptyMasterContent,
  validateMasterContent,
  type MasterContent,
  type QuoteMasterKind,
} from "@testron/shared/quotation";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";
import { ensureQuotationNumbering } from "../src/lib/quotes.js";

/**
 * SPEC-0019-ADD-004 / SPEC-0018-ADD-001: seeds the quotation masters of each entity as
 * **Unconfirmed** starting values, and the quotation number series. Dev database only (guard by
 * PRAGMA identity). Creates a kind only when that entity has no version of it yet, so it never
 * overwrites anything a Super Admin has saved. Credited to the first active Super Admin.
 *
 * Sources: the handover POC's sample masters (packages/shared/tests/fixtures/quotation-poc/poc/
 * masters.js — the owner's own concept text), the engine defaults, and the entity profile. Nothing
 * is invented: values the samples do not give (bank account numbers, signatories, machine models,
 * component makes, India profile text) start empty and block approval until filled in.
 */
const prisma = new PrismaClient();
const POC_MASTERS = resolve(import.meta.dirname, "../../../packages/shared/tests/fixtures/quotation-poc/poc/masters.js");
const SEED_NOTE = "Starting values from the handover POC samples (2026-12-24). Check, edit and confirm.";

type PocMasters = Record<string, string> & { tnc: Array<[string, string]> };

function loadPocMasters(): PocMasters {
  const sandbox: { window: { MASTERS?: PocMasters } } = { window: {} };
  runInNewContext(readFileSync(POC_MASTERS, "utf8"), sandbox, { timeout: 1000 });
  const masters = sandbox.window.MASTERS;
  if (!masters) throw new Error("POC masters.js did not define MASTERS");
  return masters;
}

function bankFromPoc(text: string): Record<string, string> {
  const pairs = new Map(text.split("\n").map((l) => l.split("|").map((p) => p.trim()) as [string, string]));
  const real = (v: string | undefined) => (v && !/filled from/i.test(v) ? v : "");
  const [bankName, ...addr] = (pairs.get("Bank") ?? "").split(",").map((p) => p.trim());
  return { beneficiary: real(pairs.get("Beneficiary")), bankName: real(bankName), bankAddress: addr.join(", "), branch: real(pairs.get("Branch")) };
}

function contentFor(kind: QuoteMasterKind, entity: { code: string; legalName: string; address: string; trn: string; website: string; email: string; phone: string }, poc: PocMasters): { content: MasterContent; note: string } {
  const base = emptyMasterContent(kind);
  const uae = entity.code === "uae";
  switch (kind) {
    case "company": {
      const profile = uae
        ? {
            about: poc.about,
            mission: poc.mission,
            vision: poc.vision,
            competencies: poc.competencies,
            facility: poc.facility,
            industries: poc.industries,
            why: poc.why.split("\n").filter(Boolean).map((line) => {
              const [icon = "", title = "", text = ""] = line.split("|").map((p) => p.trim());
              return { icon, title, text };
            }),
          }
        : {};
      return {
        content: {
          ...base,
          legalName: entity.legalName,
          registrationLabel: uae ? "TRN" : "GSTIN",
          registrationNumber: entity.trn,
          address: entity.address,
          state: uae ? "Ajman" : DEFAULT_TAX_SETTINGS.homeState,
          country: uae ? "United Arab Emirates" : "India",
          phone: entity.phone,
          email: entity.email,
          website: entity.website,
          maxDia: poc.maxDia,
          ...profile,
        },
        note: uae ? SEED_NOTE : `${SEED_NOTE} The India company profile text is still needed.`,
      };
    }
    case "bank":
      return { content: { ...base, ...(uae ? bankFromPoc(poc.bank) : {}) }, note: `${SEED_NOTE} Account number, IBAN and SWIFT are still needed.` };
    case "clauses":
      return {
        content: {
          ...base,
          summary: poc.summary,
          offerNote: poc.offerNote,
          siteNote: poc.siteNote,
          packing: poc.packing,
          inspection: poc.inspection,
          terms: poc.tnc.map(([title, text]) => ({ title, text, appliesTo: "all" })),
        },
        note: uae ? SEED_NOTE : `${SEED_NOTE} Copied from the UAE sample text, which names Testron Engineering FZC LLC: edit for India before confirming.`,
      };
    case "charges":
      return { content: { ...base, validityDays: "30", charges: DEFAULT_CHARGES.map((c) => ({ label: c.label, mode: c.mode, amount: c.amount })) }, note: SEED_NOTE };
    case "tax": {
      const d = DEFAULT_TAX_SETTINGS;
      return {
        content: { gstPercent: d.gstPercent, homeState: d.homeState, homeStateAliases: d.homeStateAliases.join(", "), indiaExportWording: d.indiaExportWording, vatPercent: d.vatPercent, uaeExportWording: d.uaeExportWording },
        note: `${SEED_NOTE} Export wording to be confirmed by the owner.`,
      };
    }
    case "rules":
      return { content: { doDi: poc.doDi, torqueLimit: poc.torqueLimit, tables: JSON.stringify(DEFAULT_RULE_TABLES, null, 2) }, note: SEED_NOTE };
    default:
      return { content: base, note: "Empty: to be filled in from the owner's quotations." };
  }
}

async function main() {
  await assertConnectedToLegacyActiveDevDatabase(prisma);
  const poc = loadPocMasters();
  const actor = await prisma.user.findFirstOrThrow({ where: { role: "super_admin", active: true, deletedAt: null }, orderBy: { id: "asc" } });
  const entities = await prisma.entity.findMany({ where: { active: true }, orderBy: { id: "asc" } });
  for (const entity of entities) {
    let created = 0;
    for (const kind of QUOTE_MASTER_KINDS) {
      if (await prisma.quoteMasterVersion.count({ where: { entityId: entity.id, kind } })) continue;
      const { content, note } = contentFor(kind, entity, poc);
      const checked = validateMasterContent(kind, content);
      if (!checked.ok) throw new Error(`${entity.code} ${kind}: ${checked.error}`);
      await prisma.quoteMasterVersion.create({ data: { entityId: entity.id, kind, version: 1, content: checked.value, status: "unconfirmed", note, changedById: actor.id } });
      created += 1;
    }
    const numbering = await prisma.$transaction((tx) => ensureQuotationNumbering(tx, entity, actor.id));
    console.log(`${entity.code}: ${created} quotation masters created; quotation series ${numbering.created ? "created" : "already set"} (${numbering.config.prefix}YYYY-MM-NNNN).`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
