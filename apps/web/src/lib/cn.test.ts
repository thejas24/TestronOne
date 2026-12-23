import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn (CHG-000043)", () => {
  it("keeps the app's text sizes next to text colours", () => {
    expect(cn("text-button font-button", "text-primary-foreground")).toBe("text-button font-button text-primary-foreground");
  });
  it("still lets a later size or colour replace an earlier one", () => {
    expect(cn("text-table", "text-label")).toBe("text-label");
    expect(cn("text-muted-foreground", "text-danger-foreground")).toBe("text-danger-foreground");
  });
});
