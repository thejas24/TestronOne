import { describe, expect, it } from "vitest";
import { shouldAskResume } from "./resume";

const NOW = Date.parse("2026-12-28T10:00:00Z");
const base = { editable: true, hasStepInUrl: false, lockVersion: 5, wizardStep: 3, updatedById: 1, meId: 1, now: NOW };
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe("CHG-000089: when reopening a draft asks Continue or Start Over", () => {
  it("does not ask for your own recent draft", () => {
    expect(shouldAskResume({ ...base, updatedAt: ago(1) })).toBe(false);
  });
  it("asks when someone else saved it last", () => {
    expect(shouldAskResume({ ...base, updatedAt: ago(1), updatedById: 2 })).toBe(true);
  });
  it("asks when it was last saved more than 7 days ago", () => {
    expect(shouldAskResume({ ...base, updatedAt: ago(8) })).toBe(true);
    expect(shouldAskResume({ ...base, updatedAt: ago(6.9) })).toBe(false);
  });
  it("never asks for a new draft, a read-only revision or a link to a step", () => {
    expect(shouldAskResume({ ...base, updatedAt: ago(30), updatedById: 2, lockVersion: 1, wizardStep: 0 })).toBe(false);
    expect(shouldAskResume({ ...base, updatedAt: ago(30), updatedById: 2, editable: false })).toBe(false);
    expect(shouldAskResume({ ...base, updatedAt: ago(30), updatedById: 2, hasStepInUrl: true })).toBe(false);
  });
});
