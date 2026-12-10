const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const targets = [
  { label: "development database", abs: path.resolve(__dirname, "..", "prisma", "dev.local.sqlite") },
  { label: "isolated security test database", abs: path.resolve(__dirname, "..", "prisma", "security.test.sqlite") },
];

const EXPECTED_TABLES = ["User", "Entity", "UserEntityAccess", "Lead", "Quotation", "QuotationLineItem", "LeadDocument"];

for (const t of targets) {
  console.log(`\n=== ${t.label} ===`);
  console.log("absolute path:", t.abs);
  if (!fs.existsSync(t.abs)) {
    console.log("EXISTS: NO -- refusing to open, would silently create an empty database");
    continue;
  }
  console.log("EXISTS: yes, size", fs.statSync(t.abs).size, "bytes");

  // Opened explicitly read-only: "readOnly: true" throws SQLITE_CANTOPEN if the file is
  // missing, instead of silently creating a new empty database the way a read-write open does.
  const db = new DatabaseSync(t.abs, { readOnly: true });
  try {
    const tableRows = db.prepare("SELECT name FROM sqlite_master WHERE type='table';").all();
    const tableNames = tableRows.map((r) => r.name);
    console.log("table count:", tableNames.length);
    const missing = EXPECTED_TABLES.filter((name) => !tableNames.includes(name));
    console.log("expected-table check:", missing.length === 0 ? "all present" : `MISSING: ${missing.join(", ")}`);

    const integrity = db.prepare("PRAGMA integrity_check;").all();
    console.log("integrity_check:", JSON.stringify(integrity));
    const fk = db.prepare("PRAGMA foreign_key_check;").all();
    console.log("foreign_key_check rows:", JSON.stringify(fk));
  } finally {
    db.close();
  }
}
