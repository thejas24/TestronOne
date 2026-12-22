import { describe, expect, it } from "vitest";
import { classifyMatch, FUZZY_NAME_THRESHOLD, normalizeCompanyName, similarity, websiteDomain } from "../src/lib/companyMatching.js";

const uae = "United Arab Emirates";
const c = (legalName: string, country = uae, website = "") => ({ legalName, country, website });

describe("SPEC-0017 Rule 012 company matching", () => {
  it("threshold is the approved central value", () => expect(FUZZY_NAME_THRESHOLD).toBe(0.85));
  it("normalises legal suffix variants to one form", () => {
    expect(normalizeCompanyName("Alfa Plast L.L.C.").full).toBe("alfa plast llc");
    expect(normalizeCompanyName("Alfa Plast LLC").full).toBe("alfa plast llc");
    expect(normalizeCompanyName("Alfa Plast Private Limited").full).toBe(normalizeCompanyName("Alfa Plast Pvt. Ltd").full);
  });
  it("LLC versus L.L.C. in the same country is STRONG", () => {
    expect(classifyMatch(c("Alfa Plast LLC"), c("alfa  plast L.L.C."))?.tier).toBe("strong");
  });
  it("different legal structure is POSSIBLE, not strong", () => {
    const m = classifyMatch(c("Alfa Plast LLC"), c("Alfa Plast FZE"));
    expect(m?.tier).toBe("possible");
    expect(m?.reasons[0]).toMatch(/legal structure/);
  });
  it("same website domain is POSSIBLE even with a different name", () => {
    expect(classifyMatch(c("Zeta Corp", uae, "https://www.alfaplast.com/en"), c("Other Name", uae, "alfaplast.com"))?.tier).toBe("possible");
  });
  it("spelling variation matches at 0.85, distinct names do not", () => {
    expect(classifyMatch(c("Alfa Plastics Industries"), c("Alpha Plastics Industries"))?.tier).toBe("possible");
    expect(classifyMatch(c("Alfa Plast"), c("Delta Pack"))).toBeNull();
  });
  it("a pair just below the threshold does not match", () => {
    expect(similarity("abcdefghij", "abcdefgxyz")).toBeLessThan(0.85);
    expect(classifyMatch(c("Abcdefghij Trading"), c("Abcdefgxyz Trading"))).toBeNull();
  });
  it("short cores are compared exactly only", () => {
    expect(classifyMatch(c("ABC LLC"), c("ABD LLC"))).toBeNull();
    expect(classifyMatch(c("ABC LLC"), c("abc l.l.c."))?.tier).toBe("strong");
  });
  it("same name in a different country is only possible", () => {
    expect(classifyMatch(c("Alfa Plast LLC", "India"), c("Alfa Plast LLC", uae))?.tier).toBe("possible");
  });
  it("websiteDomain handles protocol, www, port and junk", () => {
    expect(websiteDomain("HTTPS://www.Example.com:8080/a?b")).toBe("example.com");
    expect(websiteDomain("not a site")).toBe("");
  });
});
