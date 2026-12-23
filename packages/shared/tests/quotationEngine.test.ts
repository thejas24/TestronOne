/**
 * SPEC-0005-ADD-002 Phase 1: the ported engine against the POC's saved results
 * (tests/fixtures/quotation-poc/reference/expected). Those files are oracles: never edit them to
 * make a test pass. Each sample runs twice: from the PDF field values, and from our own stored
 * answer format (the way a lead holds its requirement), which must give the same result.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateRequirementAnswers } from "../src/requirementForms.js";
import {
  answersToFormValues,
  diffPartRevisions,
  formAtoms,
  formValuesToAnswers,
  offerTotals,
  pdfFieldNames,
  quoteStateFromAnswers,
  quoteStateFromForm,
  REQUIREMENT_OF_CODE,
  snapshotPart,
  type FormCode,
  type PartSnapshot,
} from "../src/quotation/index.js";

const FIXTURES = join(__dirname, "fixtures", "quotation-poc");
const EXPECTED = join(FIXTURES, "reference", "expected");
const TODAY = "2026-12-23"; // fixed in the POC reference, because machine age and dates depend on it

type Sample = { form: string; answers: Record<string, string>; notesToCheck: string[]; scopeEvidence: unknown; requestedDates: unknown; snapshot: PartSnapshot };
const read = <T>(name: string): T => JSON.parse(readFileSync(join(EXPECTED, name), "utf8")) as T;
const samples = readdirSync(EXPECTED)
  .filter((f) => f.startsWith("TE-QF-"))
  .map((file) => ({ file, code: file.slice(6, 9) as FormCode, data: read<Sample>(file) }));

/** The POC's form-fields.js, read as data (it is never executed). */
function pocFormFields(): Record<string, { sections: string[]; fields: Array<[string, string, number, number]> }> {
  const src = readFileSync(join(FIXTURES, "poc", "form-fields.js"), "utf8");
  return JSON.parse(src.slice(src.indexOf("=") + 1).trim().replace(/;\s*$/, ""));
}

describe("SPEC-0005-ADD-002 answer mapping (our forms <-> TE-QF PDF fields)", () => {
  const ff = pocFormFields();
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const code of ["001", "002", "004", "005"] as FormCode[]) {
    it(`TE-QF-${code}: same field count, order, kind and labels as the PDF`, () => {
      const pdf = ff[code]?.fields ?? [];
      const atoms = formAtoms(REQUIREMENT_OF_CODE[code]);
      expect(pdfFieldNames(code)).toEqual(pdf.map((a) => a[0]));
      expect(atoms).toHaveLength(pdf.length);
      const labelMismatch: string[] = [];
      atoms.forEach((a, i) => {
        const p = pdf[i];
        if (!p) return;
        expect(a.name).toBe(p[0]);
        expect(a.kind === "check").toBe(p[2] === 1);
        const pl = norm(p[1]);
        if (!(pl === norm(a.label) || pl.endsWith(norm(a.label)))) labelMismatch.push(`${p[0]}: "${p[1]}" vs "${a.label}"`);
      });
      // TE-QF-002's last two PDF labels are cut short in the PDF itself (f0769, f0777); same positions.
      expect(labelMismatch).toEqual(code === "002" ? [expect.stringMatching(/^f0769:/), expect.stringMatching(/^f0777:/)] : []);
    });
  }

  it("every sample answer has a known field and survives the trip into our format and back", () => {
    for (const s of samples) {
      const type = REQUIREMENT_OF_CODE[s.code];
      const names = new Set(pdfFieldNames(s.code));
      expect(Object.keys(s.data.answers).filter((k) => !names.has(k)), s.file).toEqual([]);
      const ours = formValuesToAnswers(type, s.data.answers);
      const valid = validateRequirementAnswers([type], { [type]: ours });
      expect(valid.ok ? "" : valid.error, s.file).toBe("");
      expect(answersToFormValues(type, ours).vals, s.file).toEqual(s.data.answers);
    }
  });

  it("notes extra entries of a repeatable section instead of dropping them silently", () => {
    const { notes } = answersToFormValues("spares", { "@s05": [{}, {}, {}] });
    expect(notes).toEqual([expect.stringMatching(/has 3 entries\. The suggestions use the first one only/)]);
  });
});

describe("SPEC-0005-ADD-002 engine matches the POC reference results", () => {
  for (const s of samples) {
    it(`${s.file}: from the PDF field values`, () => {
      const S = quoteStateFromForm(s.code, s.data.answers, { today: TODAY });
      const q = S.q[S.type];
      expect(q?.notes?.map((n) => n.t)).toEqual(s.data.notesToCheck);
      expect(JSON.parse(JSON.stringify(q?.sp))).toEqual(s.data.scopeEvidence);
      expect(q?.dates).toEqual(s.data.requestedDates);
      expect(snapshotPart(S)).toEqual(s.data.snapshot);
    });

    it(`${s.file}: from the lead's stored answers (our format)`, () => {
      const type = REQUIREMENT_OF_CODE[s.code];
      const answers = formValuesToAnswers(type, s.data.answers);
      const S = quoteStateFromAnswers(s.data.snapshot.type, answers, { today: TODAY });
      expect(S.q[S.type]?.notes?.map((n) => n.t)).toEqual(s.data.notesToCheck);
      expect(snapshotPart(S)).toEqual(s.data.snapshot);
    });
  }

  it("re-quote R0 -> R1 gives the saved snapshots and change list", () => {
    const first = samples.find((s) => s.file === "TE-QF-001-sample-1.json");
    if (!first) throw new Error("sample missing");
    const S = quoteStateFromForm(first.code, first.data.answers, { today: TODAY });
    const q = S.q.machine;
    if (!q) throw new Error("no machine part");
    q.pending = false;
    q.gp = { Extruder: "60000", "Feeding and venting": "9000", "Electrical and control": "11000", "Tools and start-up spares": "2500", Services: "4000" };
    const charge = q.ex[0];
    if (charge) charge[5] = "3000";
    const r0 = snapshotPart(S);
    S.f.rev = "1";
    q.v.out = 450;
    q.sp.motor = { s: "T", src: "you", e: "", chk: false };
    q.gp.Extruder = "67500";
    S.f.discount = "3";
    q.t.weeks = "18";
    const r1 = snapshotPart(S, 2);
    expect(r0).toEqual(read("requote-R0.json"));
    expect(r1).toEqual(read("requote-R1.json"));
    expect(diffPartRevisions(r0, r1)).toEqual(read("requote-R0-to-R1-changes.json"));
    expect(diffPartRevisions(r0, r0).count).toBe(0);
  });

  it("pricing cases: exact minor units, discount on goods only, tax after freight and discount", () => {
    const cases = read<Array<{ name: string; lines: Array<[number, string]>; freight: string; discountPercent: number; taxPercent: number; expected: Record<string, string> }>>("pricing-cases.json");
    const minor = (s: string) => Math.round(Number(s) * 100);
    for (const c of cases) {
      const t = offerTotals(c.lines.map(([q, r]) => ({ q, r, a: 0 })), c.freight, c.discountPercent, c.taxPercent);
      expect({ goods: t.goods, subtotal: t.sub, discount: t.dis, tax: t.tax, total: t.total }, c.name).toEqual({
        goods: minor(c.expected.goods ?? ""), subtotal: minor(c.expected.subtotal ?? ""), discount: minor(c.expected.discount ?? ""), tax: minor(c.expected.tax ?? ""), total: minor(c.expected.total ?? ""),
      });
    }
  });
});
