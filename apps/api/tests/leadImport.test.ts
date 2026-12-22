import { describe, expect, it } from "vitest";
import { importLeadsFromCsv, templateRows } from "../src/lib/leadImport.js";

describe("SPEC-0004-TC-001 CSV import safeguards", () => {
  const upload = (name: string, contents: string) => importLeadsFromCsv({
    originalname: name, mimetype: "text/csv", buffer: Buffer.from(contents),
  } as Express.Multer.File, 1, 2, 3);

  it("rejects binary input and unsupported extensions before company matching", async () => {
    await expect(upload("sample.csv", "a\0b")).rejects.toThrow("Upload a CSV file");
    await expect(upload("sample.exe", "a,b")).rejects.toThrow("Upload a CSV file");
  });

  it("keeps import closed even for the supplied template until company matching exists", async () => {
    const csv = templateRows().map(row => row.join(",")).join("\n");
    await expect(upload("sample.csv", csv)).rejects.toThrow("requires a matched Company");
  });
});
