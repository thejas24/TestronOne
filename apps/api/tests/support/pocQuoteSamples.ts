import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import type { MasterContent, QuotePagesInput } from "@testron/shared/quotation";

/**
 * SPEC-0005-ADD-002 test support: the handover POC's made-up sample masters (poc/masters.js) shaped
 * as our quotation masters, and the 8 sample requirement forms. Test data only: never real values.
 */
export const POC_FIXTURES = resolve(import.meta.dirname, "../../../../packages/shared/tests/fixtures/quotation-poc");
export const POC_TODAY = "2026-12-23";

type PocMasters = Record<string, string> & { tnc: Array<[string, string]> };

export function loadPocMasters(): PocMasters {
  const sandbox: { window: { MASTERS?: PocMasters } } = { window: {} };
  runInNewContext(readFileSync(join(POC_FIXTURES, "poc", "masters.js"), "utf8"), sandbox, { timeout: 1000 });
  if (!sandbox.window.MASTERS) throw new Error("POC masters.js did not define MASTERS");
  return sandbox.window.MASTERS;
}

export function sampleAnswers(file: string): Record<string, string> {
  return (JSON.parse(readFileSync(join(POC_FIXTURES, "reference", "expected", file), "utf8")) as { answers: Record<string, string> }).answers;
}

/** Masters for a sample issuing company. "uae" uses the POC's UAE text; "india" the same text under a made-up India name. */
export function sampleMasters(entity: "uae" | "india"): QuotePagesInput["masters"] {
  const poc = loadPocMasters();
  const uae = entity === "uae";
  const company: MasterContent = {
    legalName: uae ? "Testron Engineering FZC LLC" : "Testron Engineering Sample India Pvt Ltd",
    registrationLabel: uae ? "TRN" : "GSTIN",
    registrationNumber: uae ? "100000000000003" : "29AAAAA0000A1Z5",
    address: uae ? "Sample Tower, Floor 1\nAjman, United Arab Emirates" : "Sample Industrial Area\nBengaluru, Karnataka, India",
    state: uae ? "Ajman" : "Karnataka",
    country: uae ? "United Arab Emirates" : "India",
    phone: "+000 00 000 0000",
    email: "quotes@example.com",
    website: "www.example.com",
    footer: "Manufacturing Facility: Bengaluru, Karnataka, India",
    maxDia: poc.maxDia ?? "",
    about: poc.about ?? "",
    mission: poc.mission ?? "",
    vision: poc.vision ?? "",
    competencies: poc.competencies ?? "",
    facility: poc.facility ?? "",
    industries: poc.industries ?? "",
    why: (poc.why ?? "")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [icon = "", title = "", text = ""] = line.split("|").map((p) => p.trim());
        return { icon, title, text };
      }),
  };
  const bank: MasterContent = { beneficiary: company.legalName as string, bankName: "Sample Bank", bankAddress: "Sample Street", branch: "Main", accountNumber: "000000000000", iban: uae ? "AE000000000000000000000" : "", swift: "SAMPAEAA", ifsc: uae ? "" : "SAMP0000000", currency: "", note: "" };
  const clauses: MasterContent = {
    summary: poc.summary ?? "",
    offerNote: poc.offerNote ?? "",
    siteNote: poc.siteNote ?? "",
    packing: poc.packing ?? "",
    inspection: poc.inspection ?? "",
    terms: poc.tnc.map(([title, text]) => ({ title, text, appliesTo: "all" })),
  };
  const charges: MasterContent = { validityDays: "30", engineerDayRate: "15000", trialDays: "2", charges: [] };
  const makes: MasterContent = {
    makes: [
      { assembly: "Extruder", item: "Main motor", make: "Sample Motors" },
      { assembly: "Extruder", item: "Gearbox", make: "Sample Gears" },
      { assembly: "Panels", item: "PLC", make: "Sample Controls" },
    ],
  };
  return { company, bank, clauses, charges, makes };
}
