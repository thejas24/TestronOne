import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  REQUIREMENT_FORMS,
  REQUIREMENT_PDF_REPEAT_COPIES,
  REQUIREMENT_TYPES,
  validateRequirementAnswers,
  type AnswerValue,
  type FormField,
  type RequirementAnswers,
  type RequirementType,
  type TypeAnswers,
} from "@testron/shared";
import {
  RequirementPdfError,
  buildPreview,
  checkPdfMeta,
  generateRequirementPdf,
  interpretPdfValues,
  mergePdfAnswers,
  readRequirementPdf,
} from "../src/lib/requirementPdf.js";

/** SPEC-0004-ADD-003: generate, fill, read back. */

function sample(field: FormField, tag: string): AnswerValue | undefined {
  switch (field.kind) {
    case "heading":
      return undefined;
    case "text":
      return `${tag} ${field.id} é`;
    case "textarea":
      return `${tag} first line\nsecond line`;
    case "yesno":
      return "No";
    case "checks":
      return field.options.length > 1 ? [field.options[0]!, field.options[field.options.length - 1]!] : [field.options[0]!];
    case "table":
      return [field.columns.map((_c, i) => `${tag} r0c${i}`), field.columns.map((_c, i) => `r1c${i}`)];
  }
}

function fullAnswers(type: RequirementType): TypeAnswers {
  const out: TypeAnswers = {};
  for (const sec of REQUIREMENT_FORMS[type].sections) {
    if (sec.repeatable) {
      out[`@${sec.id}`] = Array.from({ length: REQUIREMENT_PDF_REPEAT_COPIES }, (_x, b) => {
        const block: Record<string, AnswerValue> = {};
        for (const f of sec.fields) {
          const v = sample(f, `b${b}`);
          if (v !== undefined) block[f.id] = v;
        }
        return block;
      });
    } else {
      for (const f of sec.fields) {
        const v = sample(f, "a");
        if (v !== undefined) out[f.id] = v;
      }
    }
  }
  return out;
}

async function generate(types: RequirementType[], answers: RequirementAnswers, leadNumber = "TE-TEST-1") {
  return generateRequirementPdf({ leadNumber, companyName: "Synthetic Plastics LLC", types, answers });
}

describe("requirements PDF round trip", { timeout: 30_000 }, () => {
  for (const type of REQUIREMENT_TYPES) {
    it(`reads back every answer of ${REQUIREMENT_FORMS[type].code}`, async () => {
      const answers = { [type]: fullAnswers(type) } as RequirementAnswers;
      expect(validateRequirementAnswers([type], answers).ok).toBe(true);
      const bytes = await generate([type], answers);
      const read = await readRequirementPdf(bytes);
      expect(checkPdfMeta(read, "TE-TEST-1")).toEqual([]);
      const got = interpretPdfValues(read.values, [type]);
      expect(got.unknownFields).toEqual([]);
      expect(got.skipped).toEqual([]);
      expect(got.answers).toEqual(answers);
    });
  }

  it("reads what a customer typed into an empty PDF", async () => {
    const bytes = await generate(["machinery", "spares"], {});
    const doc = await PDFDocument.load(bytes);
    const form = doc.getForm();
    form.getTextField("machinery.s02.target-output-kg-hr").setText("850");
    form.getCheckBox("machinery.s02.project-type.o1").check();
    form.getTextField("spares.s04-item2.oem-part-number").setText("PN-77");
    const filled = await readRequirementPdf(await doc.save({ objectsPerTick: 1000 }));
    const got = interpretPdfValues(filled.values, ["machinery", "spares"]);
    expect(got.answers.machinery).toEqual({ "target-output-kg-hr": "850", "project-type": ["Capacity expansion"] });
    expect(got.answers.spares).toEqual({ "@s04": [{}, { "oem-part-number": "PN-77" }] });
    expect(validateRequirementAnswers(["machinery", "spares"], got.answers).ok).toBe(true);
  });

  it("ignores answers for a form that is not ticked on the lead", async () => {
    const answers: RequirementAnswers = { machinery: { "target-output-kg-hr": "1" }, service: fullAnswers("service") };
    const read = await readRequirementPdf(await generate(["machinery", "service"], answers));
    const got = interpretPdfValues(read.values, ["machinery"]);
    expect(got.ignoredTypes).toEqual(["service"]);
    expect(Object.keys(got.answers)).toEqual(["machinery"]);
    expect(got.unknownFields).toEqual([]);
  });

  it("shows characters a PDF font cannot hold as ? and treats them as unchanged", async () => {
    const answers: RequirementAnswers = { machinery: { "target-output-kg-hr": "≤ 900 kg/h Größe" } };
    const read = await readRequirementPdf(await generate(["machinery"], answers));
    const got = interpretPdfValues(read.values, ["machinery"]);
    expect(got.answers.machinery?.["target-output-kg-hr"]).toBe("? 900 kg/h Größe");
    expect(mergePdfAnswers(answers, got.answers, true).rows[0]?.state).toBe("same");
  });
});

describe("requirements PDF checks", () => {
  it("refuses a PDF made for another lead", async () => {
    const read = await readRequirementPdf(await generate(["service"], {}, "TE-OTHER"));
    expect(() => checkPdfMeta(read, "TE-TEST-1")).toThrow(/made for lead TE-OTHER/);
    try {
      checkPdfMeta(read, "TE-TEST-1");
    } catch (e) {
      expect((e as RequirementPdfError).status).toBe(409);
    }
  });

  it("refuses a flat PDF with no form fields", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const read = await readRequirementPdf(await doc.save({ objectsPerTick: 1000 }));
    expect(() => checkPdfMeta(read, "TE-TEST-1")).toThrow(/No form fields/);
  });

  it("refuses a fillable PDF that was not made by the app", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    doc.getForm().createTextField("machinery.s02.target-output-kg-hr").addToPage(page, { x: 10, y: 10 });
    const read = await readRequirementPdf(await doc.save({ objectsPerTick: 1000 }));
    expect(() => checkPdfMeta(read, "TE-TEST-1")).toThrow(/not made by Testron ONE/);
  });

  it("refuses a file that is not a PDF", async () => {
    await expect(readRequirementPdf(new TextEncoder().encode("%PDF-1.7 not really"))).rejects.toThrow(/could not be read/);
  });

  it("lists field names it does not recognise", async () => {
    const doc = await PDFDocument.load(await generate(["process_rd"], {}));
    doc.getForm().createTextField("process_rd.s02.removed-question").setText("x");
    const read = await readRequirementPdf(await doc.save({ objectsPerTick: 1000 }));
    expect(interpretPdfValues(read.values, ["process_rd"]).unknownFields).toEqual(["process_rd.s02.removed-question"]);
  });

  it("warns when the PDF is from another form revision", async () => {
    const doc = await PDFDocument.load(await generate(["service"], {}));
    doc.getForm().getTextField("testron_meta").setText(JSON.stringify({ v: 1, lead: "TE-TEST-1", forms: { service: "TE-QF-004/99" } }));
    const read = await readRequirementPdf(await doc.save({ objectsPerTick: 1000 }));
    expect(checkPdfMeta(read, "TE-TEST-1")[0]).toMatch(/TE-QF-004\/99/);
  });
});

describe("merging PDF answers", () => {
  const current: RequirementAnswers = { machinery: { "target-output-kg-hr": "500", "annual-production-tonnes": "" } };
  const incoming: RequirementAnswers = { machinery: { "target-output-kg-hr": "800", "annual-production-tonnes": "4000", "operating-hours-per-day": "24" } };

  it("fills only empty questions by default", () => {
    const { merged, counts } = mergePdfAnswers(current, incoming, false);
    expect(counts).toEqual({ new: 2, same: 0, different: 1 });
    expect(merged.machinery).toEqual({ "target-output-kg-hr": "500", "annual-production-tonnes": "4000", "operating-hours-per-day": "24" });
  });

  it("replaces answers when asked", () => {
    const { merged } = mergePdfAnswers(current, incoming, true);
    expect(merged.machinery?.["target-output-kg-hr"]).toBe("800");
  });

  it("merges repeatable items question by question", () => {
    const cur: RequirementAnswers = { spares: { "@s04": [{ "oem-part-number": "A1" }] } };
    const inc: RequirementAnswers = { spares: { "@s04": [{ "oem-part-number": "A2", "element-description": "4" }, { "oem-part-number": "B1" }] } };
    const { merged } = mergePdfAnswers(cur, inc, false);
    expect(merged.spares?.["@s04"]).toEqual([{ "oem-part-number": "A1", "element-description": "4" }, { "oem-part-number": "B1" }]);
  });

  it("builds a preview without changing anything", async () => {
    const read = await readRequirementPdf(await generate(["machinery"], incoming));
    const preview = buildPreview("filled.pdf", current, read, ["machinery"], []);
    expect(preview.counts).toEqual({ new: 2, same: 0, different: 1 });
    expect(preview.rows.find((r) => r.state === "different")).toMatchObject({ current: "500", incoming: "800" });
  });
});
