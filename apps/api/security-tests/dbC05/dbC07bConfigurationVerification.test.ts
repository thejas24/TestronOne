import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import { API_DIR, ENVIRONMENTS, TEST_RUNS_DIR } from "../../src/lib/environmentRegistryAccess.js";
import { initializeSystemConfiguration, verifyStaticConfigurationAndZeroBusinessData } from "../../src/lib/configurationInitializer.js";

// A new private STATIC registration in this worker only. Never repoint an existing environment.
const owned = new Map<string, string>();
let folder: string;
let environmentId: string;
let initialized: Buffer;
let registered = false;

function identity(file: string, directory = false) {
  const stat = lstatSync(file, { bigint: true });
  if (realpathSync.native(file) !== file || !(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1n)) {
    throw Error("Unexpected fixture path: " + file);
  }
  return [stat.dev, stat.ino, stat.birthtimeNs].join(":");
}

function target(data: Buffer, sql: string) {
  const file = join(folder, "case-" + owned.size + ".sqlite");
  writeFileSync(file, data, { flag: "wx" });
  owned.set(file, identity(file));
  const connection = new DatabaseSync(file);
  try { connection.exec(sql); } finally { connection.close(); }
  ENVIRONMENTS[environmentId].databasePaths = [file];
  vi.stubEnv("DATABASE_URL", "file:" + file.replaceAll("\\", "/"));
  return file;
}

beforeAll(async () => {
  identity(TEST_RUNS_DIR, true);
  folder = mkdtempSync(join(TEST_RUNS_DIR, "h2b2-"));
  owned.set(folder, identity(folder, true));
  console.log("H2-B2 private directory", folder);
  environmentId = "TEST-" + folder.split(/[\\/]/).pop();
  const uploads = join(folder, "uploads");
  mkdirSync(uploads);
  owned.set(uploads, identity(uploads, true));
  if (environmentId in ENVIRONMENTS) throw Error("Existing registry entry");
  ENVIRONMENTS[environmentId] = {
    id: environmentId, label: "H2-B2", purpose: "isolated config verification", status: "test",
    databasePaths: [], databaseRoot: folder, uploadPaths: [uploads], policyType: "STATIC",
    schemaIdentitySource: "initial_create.sql", operations: { configInit: true },
    permissions: { read: false, write: false, initialize: false, cleanup: false },
  };
  registered = true;
  vi.stubEnv("UPLOAD_ROOT", uploads);
  const schema = readFileSync(join(API_DIR, "prisma/sql/initial_create.sql"), "utf8");
  // Advance independent sequences so no association can rely on IDs being 1 and 2.
  const base = target(Buffer.alloc(0), schema + "\nINSERT INTO sqlite_sequence(name,seq) VALUES " +
    "('Entity',40),('EntityConfiguration',70),('RequirementCategory',90),('RequirementSubcategory',120);");
  await initializeSystemConfiguration({ staticTarget: { environmentId }, explicitlyAuthorized: true });
  ENVIRONMENTS[environmentId].operations = { readOnly: true };
  initialized = readFileSync(base);
}, 20000);

afterAll(() => {
  vi.unstubAllEnvs();
  if (registered) delete ENVIRONMENTS[environmentId];
  if (!folder || !owned.has(folder)) return;
  const uploads = join(folder, "uploads");
  for (const [entry, id] of owned) expect(identity(entry, entry === folder || entry === uploads)).toBe(id);
  expect(readdirSync(folder).map(name => join(folder, name)).sort()).toEqual([...owned.keys()].filter(x => x !== folder).sort());
  expect(readdirSync(uploads)).toEqual([]);
  for (const [file, id] of owned) {
    if (file === folder || file === uploads) continue;
    expect(identity(file)).toBe(id);
    unlinkSync(file);
  }
  rmdirSync(uploads);
  rmdirSync(folder);
});

function snapshot(file: string) {
  return [identity(file), createHash("sha256").update(readFileSync(file)).digest("hex"), readdirSync(folder).sort()];
}

async function check(sql: string, expected?: RegExp, data = initialized) {
  const file = target(data, sql);
  const before = snapshot(file);
  try {
    const result = verifyStaticConfigurationAndZeroBusinessData({ environmentId });
    if (expected) {
      await expect(result).rejects.toThrow(expected);
    } else {
      const verified = await result;
      expect(verified.zeroBusinessDataConfirmed).toBe(true);
      expect(verified.entityConfigurations.map(row => row.entityId)).toEqual([41, 42]);
      expect(verified.checkedZeroTables.sort()).toEqual([
        "Session", "NumberingAllocation", "NumberingSequenceState", "MasterList", "EntityCountry", "UserEntityAccess",
        "UserModuleGrant", "User", "AdministratorProvisioningAuditLog", "Company", "CompanyAddress", "CompanyFacility",
        "CompanyContact", "CompanyTaxRegistration", "CompanyComplianceDocument", "CompanyAuditLog", "Enquiry", "Lead",
        "NumberSequence", "LeadOpen", "Activity", "LeadDocument", "Product", "EditAuditLog", "Quotation",
        "QuotationLineItem", "QuotationRevisionSnapshot", "QuotationWizardLayout", "ReminderDigestSend",
      ].sort());
    }
  } finally {
    expect(snapshot(file)).toEqual(before);
  }
}

it("accepts the actual initializer output with independent generated keys", () => check(""));
it("accepts generated date variation and unordered audit JSON", () => check(
  "UPDATE EntityConfiguration SET updatedAt=CURRENT_TIMESTAMP; UPDATE EntityConfigurationAuditLog " +
  "SET changes=json_object('timezone',json_extract(changes,'$.timezone'),'baseCurrency',json_extract(changes,'$.baseCurrency'));"));
it("refuses an empty schema instead of silently skipping missing tables", () => check("", /Schema mismatch/, Buffer.alloc(0)));

const cases: [string, string, RegExp][] = [
  ["extra inactive entity", "INSERT INTO Entity(code,name,active) VALUES('extra','Synthetic',0)", /Entity: unexpected/],
  ["incorrect display name", "UPDATE Entity SET name='Other'", /incorrect name/],
  ["inactive entity", "UPDATE Entity SET active=0", /incorrect active/],
  ["unexpected fallback", "UPDATE Entity SET isFallback=1 WHERE code='uae'", /isFallback/],
  ["missing configuration", "DELETE FROM EntityConfiguration WHERE entityId=41", /EntityConfiguration .*found 0/],
  ["wrong currency", "UPDATE EntityConfiguration SET baseCurrency='USD'", /baseCurrency/],
  ["wrong timezone", "UPDATE EntityConfiguration SET timezone='UTC'", /timezone/],
  ["owner stamp", "UPDATE EntityConfiguration SET ownerConfiguredAt=CURRENT_TIMESTAMP", /ownerConfiguredAt/],
  ["unexpected settings", "UPDATE EntityConfiguration SET extendedSettingsJson='{}'", /extendedSettingsJson/],
  ["invalid generated timestamp", "UPDATE EntityConfiguration SET updatedAt='bad'", /invalid updatedAt/],
  ["extra category", "INSERT INTO RequirementCategory(code,label) VALUES('extra','Synthetic')", /RequirementCategory: unexpected/],
  ["changed category code", "UPDATE RequirementCategory SET code='other' WHERE code='service'", /RequirementCategory .*found 0/],
  ["category label", "UPDATE RequirementCategory SET label='Other'", /incorrect label/],
  ["subcategory order", "UPDATE RequirementSubcategory SET sortOrder=9", /sortOrder/],
  ["missing subcategory", "UPDATE QuestionnaireMapping SET subcategoryId=NULL; DELETE FROM RequirementSubcategory", /RequirementSubcategory .*found 0/],
  ["wrong mapping parent", "UPDATE QuestionnaireMapping SET categoryId=93 WHERE formCode='TE-QF-002'", /incorrect categoryId/],
  ["wrong mapping child", "UPDATE QuestionnaireMapping SET subcategoryId=122 WHERE formCode='TE-QF-003'", /incorrect subcategoryId/],
  ["inactive mapping", "UPDATE QuestionnaireMapping SET active=0", /incorrect active/],
  ["wrong title", "UPDATE QuestionnaireMapping SET title='Other'", /incorrect title/],
  ["missing form", "DELETE FROM QuestionnaireMapping WHERE formCode='TE-QF-001'", /TE-QF-001.*found 0/],
  ["number prefix swapped", "UPDATE NumberingConfiguration SET prefix='TE-UAE-CMP-' WHERE entityId=41 AND documentType='company'", /incorrect prefix/],
  ["number type substituted", "UPDATE NumberingConfiguration SET documentType='other' WHERE documentType='company'", /NumberingConfiguration .*found 0/],
  ["inactive surplus", "INSERT INTO NumberingConfiguration(entityId,documentType,prefix,active,createdBy,updatedAt) VALUES(41,'other','X',0,0,0)", /NumberingConfiguration: unexpected/],
  ["number creator", "UPDATE NumberingConfiguration SET createdBy=2", /incorrect createdBy/],
  ["number version", "UPDATE NumberingConfiguration SET version=2", /incorrect version/],
  ["number padding", "UPDATE NumberingConfiguration SET padding=5", /incorrect padding/],
  ["number reset", "UPDATE NumberingConfiguration SET resetPolicy='yearly'", /incorrect resetPolicy/],
  ["missing audit", "DELETE FROM EntityConfigurationAuditLog WHERE configId=71", /AuditLog .*found 0/],
  ["duplicate audit", "INSERT INTO EntityConfigurationAuditLog(configId,editedBy,editKind,changes) SELECT configId,editedBy,editKind,changes FROM EntityConfigurationAuditLog LIMIT 1", /AuditLog .*found 2/],
  ["audit actor", "UPDATE EntityConfigurationAuditLog SET editedBy=1", /incorrect editedBy/],
  ["audit kind", "UPDATE EntityConfigurationAuditLog SET editKind='other'", /incorrect editKind/],
  ["swapped audit association", "UPDATE EntityConfigurationAuditLog SET configId=143-configId", /incorrect changes/],
  ["extra audit property", "UPDATE EntityConfigurationAuditLog SET changes=json_set(changes,'$.unexpected',1)", /incorrect changes/],
  ["invalid audit JSON", "UPDATE EntityConfigurationAuditLog SET changes='bad'", /incorrect changes/],
  ["broken foreign key", "PRAGMA foreign_keys=OFF; UPDATE QuestionnaireMapping SET categoryId=999", /Foreign key mismatch in QuestionnaireMapping/],
  ["unexpected numbering data", "INSERT INTO NumberSequence(key) VALUES('synthetic')", /zero rows in .NumberSequence/],
  ["unexpected routing data", "INSERT INTO EntityCountry(entityId,country) VALUES(41,'synthetic')", /zero rows in .EntityCountry/],
  ["unexpected product", "INSERT INTO Product(entityId,code,description,prices,updatedAt) VALUES(41,'SYNTH','Fixture','{}',0)", /zero rows in .Product/],
  ["duplicate audit member", "UPDATE EntityConfigurationAuditLog SET changes='{\"baseCurrency\":\"INR\",\"timezone\":\"Asia/Kolkata\",\"timezone\":\"Asia/Kolkata\"}' WHERE configId=71", /incorrect changes/],
  ["swapped configuration ownership", "PRAGMA foreign_keys=OFF; UPDATE EntityConfiguration SET entityId=99 WHERE entityId=41; UPDATE EntityConfiguration SET entityId=41 WHERE id=72; UPDATE EntityConfiguration SET entityId=42 WHERE id=71", /incorrect baseCurrency/],
  ["extra mapping", "INSERT INTO QuestionnaireMapping(formCode,title,categoryId) VALUES('EXTRA','Other',91)", /QuestionnaireMapping: unexpected/],
  ["inactive numbering", "UPDATE NumberingConfiguration SET active=0", /incorrect active/],
  ["inactive subcategory", "UPDATE RequirementSubcategory SET active=0", /incorrect active/],
  ["non-default terms", "UPDATE EntityConfiguration SET defaultWarrantyTerms='Other'", /incorrect defaultWarrantyTerms/],
  ["misplaced audit", "UPDATE EntityConfigurationAuditLog SET configId=71", /AuditLog .*found 2/],
  ["unexpected session record", "INSERT INTO Session VALUES('synthetic','{}',0)", /zero rows in .Session/],
];
it.each(cases)("rejects %s", async (_label, sql, reason) => check(sql, reason));
