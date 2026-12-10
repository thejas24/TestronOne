import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DUMMY_CODE_PREFIX = "DUMMY-";

/** Mirrors seed-dummy-leads.ts / seed-dummy-products.ts's own local-dev-only guard. */
async function assertLocalDevDatabase(): Promise<void> {
  const expected = resolve(import.meta.dirname, "..", "prisma", "dev.local.sqlite").toLowerCase();
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string; file: string }>>("PRAGMA database_list;");
  const main = rows.find((row) => row.name === "main");
  const actual = main?.file ? resolve(main.file).toLowerCase() : "";
  if (actual !== expected) {
    throw new Error(
      `Refusing to update dummy products: connected database is "${actual || "(unknown)"}", ` +
        `expected exactly "${expected}". This script only ever runs against the local dev database.`,
    );
  }
}

type Revision = {
  code: string;
  price: number;
  material: string;
  unit: string;
  description: string;
};

// One representative revision per entity to exercise an update (not a full rewrite of
// every field on every row) — price change, material change, unit change, and a
// description edit, each on a different product so all four kinds of change are visible.
const REVISIONS_UAE: Revision[] = [
  { code: `${DUMMY_CODE_PREFIX}EXT-SCREW-30`, price: 1375, material: "Alloy steel", unit: "pcs", description: "Extruder screw, 30mm diameter (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}EXT-BARREL-30`, price: 3400, material: "Hardened nitrided steel", unit: "pcs", description: "Extruder barrel, 30mm bore (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}DIE-HEAD-PIPE-50`, price: 2100, material: "Tool steel", unit: "set", description: "Pipe die head, 50mm (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}HEATER-BAND-150`, price: 195, material: "Ceramic / nichrome", unit: "pcs", description: "Ceramic heater band, 150mm, updated spec (synthetic demo data — safe to delete)" },
];

const REVISIONS_INDIA: Revision[] = [
  { code: `${DUMMY_CODE_PREFIX}EXT-SCREW-25`, price: 101500, material: "Alloy steel", unit: "pcs", description: "Extruder screw, 25mm diameter (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}EXT-BARREL-25`, price: 258000, material: "Hardened nitrided steel", unit: "pcs", description: "Extruder barrel, 25mm bore (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}DIE-HEAD-SHEET-40`, price: 165000, material: "Tool steel", unit: "set", description: "Sheet die head, 40mm (synthetic demo data — safe to delete)" },
  { code: `${DUMMY_CODE_PREFIX}HEATER-BAND-120`, price: 14200, material: "Ceramic / nichrome", unit: "pcs", description: "Ceramic heater band, 120mm, updated spec (synthetic demo data — safe to delete)" },
];

async function applyRevisions(entityCode: "uae" | "india", currency: "AED" | "INR", revisions: Revision[]) {
  const entity = await prisma.entity.findFirstOrThrow({ where: { code: entityCode } });
  let updated = 0;
  for (const rev of revisions) {
    const existing = await prisma.product.findFirst({ where: { entityId: entity.id, code: rev.code } });
    if (!existing) {
      console.log(`Skipping ${entityCode.toUpperCase()} ${rev.code}: not found (seed script may not have run).`);
      continue;
    }
    await prisma.product.update({
      where: { id: existing.id },
      data: {
        prices: { [currency]: rev.price },
        material: rev.material,
        unit: rev.unit,
        description: rev.description,
      },
    });
    updated += 1;
  }
  console.log(`Updated ${updated} dummy product(s) for ${entityCode.toUpperCase()}.`);
}

async function main() {
  await assertLocalDevDatabase();
  await applyRevisions("uae", "AED", REVISIONS_UAE);
  await applyRevisions("india", "INR", REVISIONS_INDIA);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
