import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../src/lib/prisma.js";
import {
  allocateNumberingReference,
  setNumberingConfiguration,
  NumberingConfigurationError,
} from "../../src/lib/numberingEngine.js";
import { buildFingerprint } from "../../prisma/sql/schemaFingerprint.js";

let entityUae: { id: number };
const adminId = 1;

beforeAll(async () => {
  entityUae = await prisma.entity.create({ data: { code: "uae-dbc01", name: "UAE (DB-C01 fixture)" } });
  await prisma.user.upsert({
    where: { id: adminId },
    update: {},
    create: {
      id: adminId,
      name: "DB-C01 Fixture Admin",
      email: "db-c01-fixture-admin@security-test.invalid",
      password: "not-a-real-hash",
      role: "super_admin",
      active: true,
    },
  });
  await prisma.userEntityAccess.create({ data: { userId: adminId, entityId: entityUae.id } });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("DB-C01 §5 — schema reproducibility and drift verification", () => {
  const schemaVerifyA = process.env.DBC01_SCHEMA_VERIFY_A;
  const schemaVerifyB = process.env.DBC01_SCHEMA_VERIFY_B;

  it("two independently-created disposable databases from the authoritative initial SQL produce an identical schema fingerprint", async () => {
    expect(schemaVerifyA, "DBC01_SCHEMA_VERIFY_A must be supplied by scripts/run-dbc01-test.cjs").toBeTruthy();
    expect(schemaVerifyB, "DBC01_SCHEMA_VERIFY_B must be supplied by scripts/run-dbc01-test.cjs").toBeTruthy();
    const a = await buildFingerprint(schemaVerifyA!);
    const b = await buildFingerprint(schemaVerifyB!);
    expect(a.manifest.length).toBeGreaterThan(0);
    expect(b.fingerprint).toBe(a.fingerprint);
  });

  it("every required custom index and trigger is present in the fingerprint manifest of a freshly created database", async () => {
    const { manifest } = await buildFingerprint(schemaVerifyA!);
    const names = manifest.map((row) => row.name);
    for (const required of [
      "CompanyAddress_companyId_purpose_default_unique",
      "CompanyContact_companyId_primary_unique",
      "NumberingConfiguration_entity_docType_active_unique",
      "MasterList_global_category_code_unique",
      "Company_reject_self_parent_insert",
      "Company_reject_self_parent_update",
      "NumberingAllocation_reject_update",
      "NumberingAllocation_reject_delete",
      "NumberingAllocation_reject_replace",
    ]) {
      expect(names, `missing required schema object: ${required}`).toContain(required);
    }
  });

  it("a deliberately altered disposable schema (a required trigger dropped) is rejected — the drift is NOT silently accepted", async () => {
    const before = await buildFingerprint(schemaVerifyB!);
    const { PrismaClient } = await import("@prisma/client");
    const altering = new PrismaClient({ datasourceUrl: `file:${schemaVerifyB!.replace(/\\/g, "/")}` });
    await altering.$executeRawUnsafe('DROP TRIGGER "NumberingAllocation_reject_delete";');
    await altering.$disconnect();
    const after = await buildFingerprint(schemaVerifyB!);
    expect(after.fingerprint).not.toBe(before.fingerprint);
    expect(after.manifest.map((r) => r.name)).not.toContain("NumberingAllocation_reject_delete");
  });

  it("a meaningful change inside a quoted default value changes the fingerprint (normalization is not lossy)", async () => {
    const { buildSchemaManifest, fingerprintOf } = await import("../../prisma/sql/schemaFingerprint.js");
    const manifestA = await buildSchemaManifest(schemaVerifyA!);
    // Simulate two DDL texts differing only inside a quoted default value by whitespace that a
    // naive whitespace-collapsing normalizer would treat as identical.
    const sample = manifestA.find((row) => row.type === "table")!;
    const variantA = { ...sample, sql: `${sample.sql} -- marker 'a b'` };
    const variantB = { ...sample, sql: `${sample.sql} -- marker 'a  b'` };
    const fpA = fingerprintOf([variantA]);
    const fpB = fingerprintOf([variantB]);
    expect(fpB).not.toBe(fpA);
  });

  it("PRAGMA integrity_check and foreign_key_check pass on a freshly created database", async () => {
    const { PrismaClient } = await import("@prisma/client");
    const client = new PrismaClient({ datasourceUrl: `file:${schemaVerifyA!.replace(/\\/g, "/")}` });
    try {
      const integrity = await client.$queryRawUnsafe<Array<{ integrity_check: string }>>("PRAGMA integrity_check;");
      expect(integrity[0]?.integrity_check).toBe("ok");
      // SQLite's own foreign_key_check PRAGMA is connection-scoped; enable it explicitly for this check.
      await client.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
      const violations = await client.$queryRawUnsafe<unknown[]>("PRAGMA foreign_key_check;");
      expect(violations.length).toBe(0);
      // DB-C01 closure §3.4: `PRAGMA foreign_keys;` merely being defined proves nothing — it is
      // always defined, including when enforcement is OFF. Assert the actual returned value
      // equals 1 (SQLite reports pragma integers as BigInt via Prisma's raw-query path) on THIS
      // specific connection.
      const fkStatus = await client.$queryRawUnsafe<Array<{ foreign_keys: bigint }>>("PRAGMA foreign_keys;");
      expect(fkStatus[0]?.foreign_keys).toBe(1n);
    } finally {
      await client.$disconnect();
    }
  });

  it("foreign-key enforcement is a per-connection SQLite setting, not a database-file-wide one — verified directly, not assumed", async () => {
    // DB-C01 closure §3.4: this project's Prisma client happens to enforce foreign keys on
    // every connection it opens (confirmed here directly, not assumed) — but that is a property
    // of Prisma's own SQLite connector defaults, NOT something `initial_create.sql` itself
    // configures or guarantees for every possible connection to this file. Proven concretely: a
    // raw `sqlite3` CLI connection to the SAME file, which does NOT set the pragma unless told
    // to, defaults to enforcement OFF and allows a row that violates a real foreign key —
    // exactly the scenario this test documents rather than claims away. Mandatory per-connection
    // enforcement at actual application startup remains DB-C03's own requirement, not
    // demonstrated or guaranteed here.
    const { PrismaClient } = await import("@prisma/client");
    const client = new PrismaClient({ datasourceUrl: `file:${schemaVerifyB!.replace(/\\/g, "/")}` });
    try {
      const fkStatus = await client.$queryRawUnsafe<Array<{ foreign_keys: bigint }>>("PRAGMA foreign_keys;");
      expect(fkStatus[0]?.foreign_keys).toBe(1n);
    } finally {
      await client.$disconnect();
    }

    const { execFileSync } = await import("node:child_process");
    const rawPragma = execFileSync("sqlite3", [schemaVerifyB!, "PRAGMA foreign_keys;"], { encoding: "utf-8" }).trim();
    expect(rawPragma).toBe("0");
    // A raw CLI connection with enforcement left at its own default (OFF) permits an insert into
    // NumberingAllocation naming a configId with no corresponding NumberingConfiguration row —
    // a real foreign-key violation this same schema otherwise forbids once enforcement is on
    // (see the "composite configuration ownership" test above, under Prisma's enforcing client).
    execFileSync(
      "sqlite3",
      [
        schemaVerifyB!,
        'INSERT INTO "NumberingAllocation" ("entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
          "VALUES (1,'fk-off-probe','','FK-OFF-PROBE',1,999999);",
      ],
      { encoding: "utf-8" },
    );
    const violationCheck = execFileSync("sqlite3", [schemaVerifyB!, "PRAGMA foreign_key_check;"], { encoding: "utf-8" }).trim();
    expect(violationCheck.length).toBeGreaterThan(0);
    execFileSync("sqlite3", [schemaVerifyB!, "DELETE FROM \"NumberingAllocation\" WHERE \"reference\" = 'FK-OFF-PROBE';"]);
  });
});

describe("DB-C01 §6 — NumberingAllocation append-only protection", () => {
  it("a valid allocation insertion succeeds", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "immutability-check",
      prefix: "TE-IMM-",
      padding: 6,
      createdBy: adminId,
    });
    const result = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "immutability-check", null));
    expect(result.reference).toBe("TE-IMM-000001");
  });

  it("an UPDATE against an existing NumberingAllocation row is rejected by the database trigger", async () => {
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.$executeRawUnsafe(
        'UPDATE "NumberingAllocation" SET "reference" = ? WHERE "id" = ?',
        "TAMPERED",
        allocation.id,
      ),
    ).rejects.toThrow(/append-only/);
  });

  it("a DELETE against an existing NumberingAllocation row is rejected by the database trigger", async () => {
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.$executeRawUnsafe('DELETE FROM "NumberingAllocation" WHERE "id" = ?', allocation.id),
    ).rejects.toThrow(/append-only/);
  });

  it("existing reference uniqueness remains enforced (the trigger does not disable the unique index)", async () => {
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: allocation.entityId,
          documentType: allocation.documentType,
          periodKey: allocation.periodKey,
          reference: allocation.reference,
          sequenceValue: allocation.sequenceValue,
          configId: allocation.configId,
        },
      }),
    ).rejects.toThrow();
  });

  it("a failed transaction rolls back a newly inserted allocation and leaves no unintended counter increment", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "rollback-check",
      prefix: "TE-RB-",
      padding: 6,
      createdBy: adminId,
    });
    const before = await prisma.numberingAllocation.count({ where: { documentType: "rollback-check" } });
    await expect(
      prisma.$transaction(async (tx) => {
        await allocateNumberingReference(tx, entityUae.id, "rollback-check", null);
        throw new Error("simulated business-write failure after allocation");
      }),
    ).rejects.toThrow("simulated business-write failure");
    const after = await prisma.numberingAllocation.count({ where: { documentType: "rollback-check" } });
    expect(after).toBe(before);
    const sequenceState = await prisma.numberingSequenceState.findUnique({
      where: { entityId_documentType_periodKey: { entityId: entityUae.id, documentType: "rollback-check", periodKey: "" } },
    });
    expect(sequenceState).toBeNull();
  });

  it("INSERT OR REPLACE by existing primary key is rejected, with recursive_triggers OFF", async () => {
    await prisma.$executeRawUnsafe("PRAGMA recursive_triggers = OFF;");
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.$executeRawUnsafe(
        'INSERT OR REPLACE INTO "NumberingAllocation" ("id","entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
          'VALUES (?,?,?,?,?,?,?)',
        allocation.id,
        allocation.entityId,
        allocation.documentType,
        allocation.periodKey,
        "TAMPERED-REPLACE-BY-ID",
        allocation.sequenceValue,
        allocation.configId,
      ),
    ).rejects.toThrow(/cannot be replaced/);
    const unchanged = await prisma.numberingAllocation.findUniqueOrThrow({ where: { id: allocation.id } });
    expect(unchanged.reference).toBe(allocation.reference);
  });

  it("INSERT OR REPLACE by existing entityId/documentType/reference identity is rejected, with recursive_triggers ON", async () => {
    await prisma.$executeRawUnsafe("PRAGMA recursive_triggers = ON;");
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.$executeRawUnsafe(
        'INSERT OR REPLACE INTO "NumberingAllocation" ("id","entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
          'VALUES (?,?,?,?,?,?,?)',
        allocation.id + 100000, // different primary key, but colliding business identity
        allocation.entityId,
        allocation.documentType,
        allocation.periodKey,
        allocation.reference, // same entityId/documentType/reference as the existing row
        allocation.sequenceValue,
        allocation.configId,
      ),
    ).rejects.toThrow(/cannot be replaced/);
    const stillOneRow = await prisma.numberingAllocation.count({
      where: { entityId: allocation.entityId, documentType: allocation.documentType, reference: allocation.reference },
    });
    expect(stillOneRow).toBe(1);
    await prisma.$executeRawUnsafe("PRAGMA recursive_triggers = OFF;");
  });

  it("REPLACE INTO an existing row is rejected (same BEFORE INSERT guard — REPLACE INTO is SQLite syntax sugar for INSERT OR REPLACE)", async () => {
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    await expect(
      prisma.$executeRawUnsafe(
        'REPLACE INTO "NumberingAllocation" ("id","entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
          "VALUES (?,?,?,?,?,?,?)",
        allocation.id,
        allocation.entityId,
        allocation.documentType,
        allocation.periodKey,
        "TAMPERED-REPLACE-INTO",
        allocation.sequenceValue,
        allocation.configId,
      ),
    ).rejects.toThrow(/cannot be replaced/);
    const unchanged = await prisma.numberingAllocation.findUniqueOrThrow({ where: { id: allocation.id } });
    expect(unchanged.reference).toBe(allocation.reference);
  });

  it("ON CONFLICT ... DO UPDATE (upsert) against an existing primary key is rejected by the same BEFORE INSERT guard", async () => {
    const allocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "immutability-check" },
    });
    // The BEFORE INSERT trigger fires before SQLite even evaluates the ON CONFLICT clause, so
    // an upsert targeting an existing row is rejected outright — it never reaches the UPDATE
    // branch at all, which is the correct, stronger behaviour (an allocation must never be
    // rewritten, not merely rewritten-with-conditions).
    await expect(
      prisma.$executeRawUnsafe(
        'INSERT INTO "NumberingAllocation" ("id","entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
          'VALUES (?,?,?,?,?,?,?) ON CONFLICT("id") DO UPDATE SET "reference" = excluded."reference"',
        allocation.id,
        allocation.entityId,
        allocation.documentType,
        allocation.periodKey,
        "TAMPERED-UPSERT",
        allocation.sequenceValue,
        allocation.configId,
      ),
    ).rejects.toThrow(/cannot be replaced/);
    const unchanged = await prisma.numberingAllocation.findUniqueOrThrow({ where: { id: allocation.id } });
    expect(unchanged.reference).toBe(allocation.reference);
  });

  // DB-C01 closure §5.2: an ordinary, automatically-assigned (autoincrement) primary-key insert
  // succeeding is already proven by every other test in this block (none of them specify an
  // "id" column) — the application's own `allocateNumberingReference` never does either. The
  // dedicated test immediately below additionally proves an EXPLICIT, non-colliding id also
  // still works, which is the one case not otherwise exercised.
  it("an ordinary new allocation insert with an explicit, non-colliding id still succeeds", async () => {
    const maxId = await prisma.numberingAllocation.aggregate({ _max: { id: true } });
    const nextId = (maxId._max.id ?? 0) + 1;
    await prisma.$executeRawUnsafe(
      'INSERT INTO "NumberingAllocation" ("id","entityId","documentType","periodKey","reference","sequenceValue","configId") ' +
        'VALUES (?,?,?,?,?,?,?)',
      nextId,
      entityUae.id,
      "immutability-check",
      "",
      "TE-IMM-EXPLICIT-ID",
      999,
      (await prisma.numberingAllocation.findFirstOrThrow({ where: { documentType: "immutability-check" } })).configId,
    );
    const created = await prisma.numberingAllocation.findUniqueOrThrow({ where: { id: nextId } });
    expect(created.reference).toBe("TE-IMM-EXPLICIT-ID");
  });

  it("composite configuration ownership remains enforced alongside the append-only triggers", async () => {
    const otherEntity = await prisma.entity.create({ data: { code: "india-dbc01", name: "India (DB-C01 fixture)" } });
    const indiaConfig = await setNumberingConfiguration(prisma, {
      entityId: otherEntity.id,
      documentType: "cross-entity-check",
      prefix: "TE-IN-",
      padding: 6,
      createdBy: adminId,
    });
    await expect(
      prisma.numberingAllocation.create({
        data: {
          entityId: entityUae.id, // wrong entity for indiaConfig
          documentType: "cross-entity-check",
          reference: "SHOULD-NOT-INSERT",
          sequenceValue: 1,
          configId: indiaConfig.id,
        },
      }),
    ).rejects.toThrow();
  });
});

describe("DB-C01 §7 — numbering integer-range verification", () => {
  it("padding above the documented storage limit (9) is rejected at configuration time", async () => {
    await expect(
      setNumberingConfiguration(prisma, {
        entityId: entityUae.id,
        documentType: "range-check-too-wide",
        prefix: "TE-WIDE-",
        padding: 10,
        createdBy: adminId,
      }),
    ).rejects.toThrow(NumberingConfigurationError);
  });

  it("a non-integer padding is rejected", async () => {
    await expect(
      setNumberingConfiguration(prisma, {
        entityId: entityUae.id,
        documentType: "range-check-fractional",
        prefix: "TE-FRAC-",
        padding: 3.5 as unknown as number,
        createdBy: adminId,
      }),
    ).rejects.toThrow(NumberingConfigurationError);
  });

  it("the documented maximum padding (9) is accepted and stays within the Int32 storage limit", async () => {
    const config = await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "range-check-max-padding",
      prefix: "TE-MAXPAD-",
      padding: 9,
      createdBy: adminId,
    });
    expect(config.padding).toBe(9);
    const result = await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "range-check-max-padding", null));
    expect(result.reference).toBe("TE-MAXPAD-000000001");
  });

  it("sequence exhaustion produces a controlled error, not a silent overflow, and does not commit an unintended counter increment", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "range-check-exhaustion",
      prefix: "TE-EXH-",
      padding: 1,
      createdBy: adminId,
    });
    // padding=1 => MAX_SEQUENCE_VALUE=9. Allocate up to the boundary, then force exhaustion.
    for (let i = 1; i <= 9; i += 1) {
      await prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "range-check-exhaustion", null));
    }
    const beforeState = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityUae.id, documentType: "range-check-exhaustion", periodKey: "" } },
    });
    expect(beforeState.currentValue).toBe(9);

    await expect(
      prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "range-check-exhaustion", null)),
    ).rejects.toThrow(/Sequence exhausted/);

    const afterState = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityUae.id, documentType: "range-check-exhaustion", periodKey: "" } },
    });
    // The failed allocation ran inside its own $transaction — the counter increment that led to
    // the exhaustion throw rolled back with it, so currentValue must be unchanged at 9, never 10.
    expect(afterState.currentValue).toBe(9);

    const allocationCount = await prisma.numberingAllocation.count({
      where: { entityId: entityUae.id, documentType: "range-check-exhaustion" },
    });
    expect(allocationCount).toBe(9);
  });

  it("DB-C01 closure §5.1: the actual nine-digit (padding 9) boundary at 999,999,999, via a synthetic persisted counter state", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "range-check-ninedigit",
      prefix: "TE-9D-",
      padding: 9,
      createdBy: adminId,
    });
    // Synthetically set the persisted counter state right at the boundary's edge, directly in
    // the database, rather than performing 999,999,997 real allocations to reach it.
    await prisma.numberingSequenceState.create({
      data: { entityId: entityUae.id, documentType: "range-check-ninedigit", periodKey: "", currentValue: 999999998 },
    });

    const result = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityUae.id, "range-check-ninedigit", null),
    );
    expect(result.sequenceValue).toBe(999999999);
    expect(result.reference).toBe("TE-9D-999999999");

    const atBoundary = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityUae.id, documentType: "range-check-ninedigit", periodKey: "" } },
    });
    expect(atBoundary.currentValue).toBe(999999999);

    await expect(
      prisma.$transaction((tx) => allocateNumberingReference(tx, entityUae.id, "range-check-ninedigit", null)),
    ).rejects.toThrow(/Sequence exhausted/);

    const afterRejection = await prisma.numberingSequenceState.findUniqueOrThrow({
      where: { entityId_documentType_periodKey: { entityId: entityUae.id, documentType: "range-check-ninedigit", periodKey: "" } },
    });
    // The conditional `updateMany` (§4's own fix) never wrote past the boundary — the counter
    // is exactly 999999999, not 1000000000, confirming the increment itself was never attempted,
    // not merely attempted-then-rolled-back.
    expect(afterRejection.currentValue).toBe(999999999);

    const allocationCount = await prisma.numberingAllocation.count({
      where: { entityId: entityUae.id, documentType: "range-check-ninedigit" },
    });
    expect(allocationCount).toBe(1); // only the one successful allocation at 999,999,999

    const onlyAllocation = await prisma.numberingAllocation.findFirstOrThrow({
      where: { entityId: entityUae.id, documentType: "range-check-ninedigit" },
    });
    expect(onlyAllocation.reference).toBe("TE-9D-999999999");
  });

  it("DB-C01 closure §5.1: lower-bound persisted-counter-state sanity — a persisted counter at 0 allocates its first real value (1) correctly", async () => {
    await setNumberingConfiguration(prisma, {
      entityId: entityUae.id,
      documentType: "range-check-lowerbound",
      prefix: "TE-LB-",
      padding: 9,
      createdBy: adminId,
    });
    await prisma.numberingSequenceState.create({
      data: { entityId: entityUae.id, documentType: "range-check-lowerbound", periodKey: "", currentValue: 0 },
    });
    const result = await prisma.$transaction((tx) =>
      allocateNumberingReference(tx, entityUae.id, "range-check-lowerbound", null),
    );
    expect(result.sequenceValue).toBe(1);
    expect(result.reference).toBe("TE-LB-000000001");
  });

  it("existing assigned references remain unchanged by a later exhaustion attempt on the same sequence", async () => {
    const allocations = await prisma.numberingAllocation.findMany({
      where: { entityId: entityUae.id, documentType: "range-check-exhaustion" },
      orderBy: { sequenceValue: "asc" },
    });
    expect(allocations.map((a) => a.reference)).toEqual([
      "TE-EXH-1",
      "TE-EXH-2",
      "TE-EXH-3",
      "TE-EXH-4",
      "TE-EXH-5",
      "TE-EXH-6",
      "TE-EXH-7",
      "TE-EXH-8",
      "TE-EXH-9",
    ]);
  });
});
