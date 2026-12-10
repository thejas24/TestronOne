import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DUMMY_CODE_PREFIX = "DUMMY-";

/**
 * Refuses to run against anything but the local dev database file, by path — not by
 * trusting NODE_ENV or any other value that could be misconfigured. Mirrors
 * seed-dummy-leads.ts's assertLocalDevDatabase() and
 * security-tests/setup/dbGuard.ts's assertSecurityTestDatabase().
 */
async function assertLocalDevDatabase(): Promise<void> {
  const expected = resolve(import.meta.dirname, "..", "prisma", "dev.local.sqlite").toLowerCase();
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string; file: string }>>("PRAGMA database_list;");
  const main = rows.find((row) => row.name === "main");
  const actual = main?.file ? resolve(main.file).toLowerCase() : "";
  if (actual !== expected) {
    throw new Error(
      `Refusing to seed dummy products: connected database is "${actual || "(unknown)"}", ` +
        `expected exactly "${expected}". This script only ever runs against the local dev database.`,
    );
  }
}

type ProductSpec = {
  code: string;
  description: string;
  material: string;
  hsnCode: string;
  unit: string;
  price: number;
};

const PRODUCTS_UAE: ProductSpec[] = [
  { code: "EXT-SCREW-30", description: "Extruder screw, 30mm diameter", material: "Alloy steel", hsnCode: "8477", unit: "pcs", price: 1250 },
  { code: "EXT-BARREL-30", description: "Extruder barrel, 30mm bore", material: "Nitrided steel", hsnCode: "8477", unit: "pcs", price: 3400 },
  { code: "DIE-HEAD-PIPE-50", description: "Pipe die head, 50mm", material: "Tool steel", hsnCode: "8480", unit: "pcs", price: 2100 },
  { code: "GEARBOX-EXT-15KW", description: "Extruder gearbox, 15kW rated", material: "Cast iron housing", hsnCode: "8483", unit: "pcs", price: 5600 },
  { code: "HEATER-BAND-150", description: "Ceramic heater band, 150mm", material: "Ceramic / nichrome", hsnCode: "8516", unit: "pcs", price: 180 },
  { code: "THERMOCOUPLE-K", description: "Type K thermocouple sensor", material: "Stainless steel", hsnCode: "9025", unit: "pcs", price: 45 },
  { code: "VACUUM-PUMP-2HP", description: "Vacuum pump unit, 2HP", material: "Cast aluminium", hsnCode: "8414", unit: "pcs", price: 980 },
  { code: "HAULOFF-BELT-SET", description: "Haul-off belt set, standard", material: "Rubber composite", hsnCode: "4010", unit: "set", price: 310 },
];

const PRODUCTS_INDIA: ProductSpec[] = [
  { code: "EXT-SCREW-25", description: "Extruder screw, 25mm diameter", material: "Alloy steel", hsnCode: "8477", unit: "pcs", price: 95000 },
  { code: "EXT-BARREL-25", description: "Extruder barrel, 25mm bore", material: "Nitrided steel", hsnCode: "8477", unit: "pcs", price: 258000 },
  { code: "DIE-HEAD-SHEET-40", description: "Sheet die head, 40mm", material: "Tool steel", hsnCode: "8480", unit: "pcs", price: 165000 },
  { code: "GEARBOX-EXT-10KW", description: "Extruder gearbox, 10kW rated", material: "Cast iron housing", hsnCode: "8483", unit: "pcs", price: 410000 },
  { code: "HEATER-BAND-120", description: "Ceramic heater band, 120mm", material: "Ceramic / nichrome", hsnCode: "8516", unit: "pcs", price: 13500 },
  { code: "THERMOCOUPLE-J", description: "Type J thermocouple sensor", material: "Stainless steel", hsnCode: "9025", unit: "pcs", price: 3200 },
  { code: "VACUUM-PUMP-1HP", description: "Vacuum pump unit, 1HP", material: "Cast aluminium", hsnCode: "8414", unit: "pcs", price: 68000 },
  { code: "HAULOFF-BELT-SET-IN", description: "Haul-off belt set, standard", material: "Rubber composite", hsnCode: "4010", unit: "set", price: 22000 },
];

async function seedFor(entityCode: "uae" | "india", currency: "AED" | "INR", specs: ProductSpec[]) {
  const entity = await prisma.entity.findFirstOrThrow({ where: { code: entityCode } });

  const existingDummyCount = await prisma.product.count({
    where: { entityId: entity.id, code: { startsWith: DUMMY_CODE_PREFIX } },
  });
  if (existingDummyCount > 0) {
    console.log(
      `Skipping ${entityCode.toUpperCase()}: ${existingDummyCount} dummy product(s) already exist ` +
        `for this entity. Not creating duplicates.`,
    );
    return;
  }

  for (const spec of specs) {
    await prisma.product.create({
      data: {
        entityId: entity.id,
        code: `${DUMMY_CODE_PREFIX}${spec.code}`,
        description: `${spec.description} (synthetic demo data — safe to delete)`,
        material: spec.material,
        hsnCode: spec.hsnCode,
        unit: spec.unit,
        prices: { [currency]: spec.price },
        active: true,
      },
    });
  }

  console.log(`Seeded ${specs.length} dummy products for ${entityCode.toUpperCase()}.`);
}

async function main() {
  await assertLocalDevDatabase();
  await seedFor("uae", "AED", PRODUCTS_UAE);
  await seedFor("india", "INR", PRODUCTS_INDIA);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
