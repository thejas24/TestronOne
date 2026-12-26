// CHG-000077: Incoterms from Masters, chosen per quotation, with freight and insurance to match.
import { describe, expect, it } from "vitest";
import {
  builtInIncotermRows,
  chargesAgainstIncoterm,
  chargesForIncoterm,
  composeIncoterm,
  defaultIncoterm,
  incotermRows,
  parseIncoterm,
  validateMasterContent,
  type QuoteCharge,
} from "../src/quotation/index.js";

const rows = incotermRows(null);
const row = (code: string) => rows.find((r) => r.code === code)!;
const charges: QuoteCharge[] = [
  { label: "Packing and forwarding", mode: "extra_at_actual", amount: "", type: "packing" },
  { label: "Transport", mode: "extra_at_actual", amount: "", type: "freight" },
  { label: "Insurance", mode: "amount", amount: "500", type: "insurance" },
];

describe("Incoterms master", () => {
  it("falls back to the eleven Incoterms 2020 rules plus Not applicable", () => {
    expect(rows.map((r) => r.code).sort()).toEqual(["CFR", "CIF", "CIP", "CPT", "DAP", "DDP", "DPU", "EXW", "FAS", "FCA", "FOB", "NA"].sort());
  });

  it("defaults: India goods FOB Nhava Sheva, UAE goods none, services Not applicable", () => {
    expect(defaultIncoterm(null, "india", "machine")).toBe("FOB – Nhava Sheva Mumbai");
    expect(defaultIncoterm(null, "uae", "spares")).toBe("");
    expect(defaultIncoterm(null, "uae", "service")).toBe("Not applicable (services)");
    const master = { terms: builtInIncotermRows(), goodsDefault: "CIF", goodsPlace: "Jebel Ali", serviceDefault: "", servicePlace: "" };
    expect(defaultIncoterm(master, "uae", "machine")).toBe("CIF – Jebel Ali");
    expect(defaultIncoterm(master, "uae", "rnd")).toBe("Not applicable (services)");
  });

  it("reads an old Incoterm text back into code and place", () => {
    expect(parseIncoterm("FOB – Nhava Sheva Mumbai", rows)).toMatchObject({ code: "FOB", place: "Nhava Sheva Mumbai" });
    expect(parseIncoterm("cif, Jebel Ali", rows)).toMatchObject({ code: "CIF", place: "Jebel Ali" });
    expect(parseIncoterm("Not applicable (services)", rows).code).toBe("NA");
    expect(parseIncoterm("Ex our works", rows).row).toBeNull();
    expect(composeIncoterm("DAP", " Riyadh ")).toBe("DAP – Riyadh");
  });

  it("CIF puts freight and insurance in the price, FOB makes them By customer; a typed amount is never wiped", () => {
    const cif = chargesForIncoterm(charges, row("CIF"));
    expect(cif.map((c) => c.mode)).toEqual(["extra_at_actual", "included", "amount"]);
    const fob = chargesForIncoterm(charges, row("FOB"));
    expect(fob.map((c) => c.mode)).toEqual(["extra_at_actual", "by_customer", "amount"]);
    expect(fob[2]!.amount).toBe("500");
    // The amount the buyer should pay is pointed out instead.
    expect(chargesAgainstIncoterm(fob, row("FOB"))).toEqual(["Insurance is in our price, but under FOB the buyer pays it."]);
    expect(chargesAgainstIncoterm(fob, row("CIF"))).toHaveLength(1);
  });

  it("a saved master with no rows still sets the defaults, and Not applicable is always known", () => {
    expect(defaultIncoterm({ goodsDefault: "CIF", goodsPlace: "Jebel Ali" }, "india", "machine")).toBe("CIF – Jebel Ali");
    expect(defaultIncoterm({ goodsDefault: "" }, "india", "machine")).toBe("");
    expect(validateMasterContent("incoterms", { goodsDefault: "XYZ" }).ok).toBe(false);
    const noNa = incotermRows({ terms: builtInIncotermRows().filter((r) => r.code !== "NA") });
    expect(parseIncoterm("Not applicable (services)", noNa).row?.code).toBe("NA");
  });

  it("keeps a space typed at the end of the place", () => {
    expect(parseIncoterm("FOB – Nhava ", rows).place).toBe("Nhava ");
  });

  it("checks codes and defaults when saving", () => {
    const terms = builtInIncotermRows();
    expect(validateMasterContent("incoterms", { terms, goodsDefault: "fob" })).toMatchObject({ ok: true, value: { goodsDefault: "FOB" } });
    expect(validateMasterContent("incoterms", { terms, goodsDefault: "XYZ" }).ok).toBe(false);
    expect(validateMasterContent("incoterms", { terms: [...terms, { ...terms[0] }] }).ok).toBe(false);
    expect(validateMasterContent("incoterms", { terms: [{ ...terms[0], code: "FOBX" }] }).ok).toBe(false);
  });
});
