import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { reserveLeadNumbers } from "../src/lib/numberSequence.js";

const prisma = new PrismaClient();

const DUMMY_DATA_REFERENCE = "manual-acceptance-dummy-data";

/**
 * Refuses to run against anything but the local dev database file, by path — not by
 * trusting NODE_ENV or any other value that could be misconfigured. Mirrors the same
 * fail-closed approach as security-tests/setup/dbGuard.ts's assertSecurityTestDatabase().
 */
async function assertLocalDevDatabase(): Promise<void> {
  const expected = resolve(import.meta.dirname, "..", "prisma", "dev.local.sqlite").toLowerCase();
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string; file: string }>>("PRAGMA database_list;");
  const main = rows.find((row) => row.name === "main");
  const actual = main?.file ? resolve(main.file).toLowerCase() : "";
  if (actual !== expected) {
    throw new Error(
      `Refusing to seed dummy leads: connected database is "${actual || "(unknown)"}", ` +
        `expected exactly "${expected}". This script only ever runs against the local dev database.`,
    );
  }
}

const COMPANIES_UAE = [
  "Al Fahim Industrial Supplies",
  "Gulf Precision Machinery LLC",
  "Desert Crane Trading FZE",
  "Emirates Extrusion Systems",
  "Burj Spare Parts Co.",
  "Falcon Valve & Fittings",
  "Sharjah Steel Works LLC",
  "Zayed Manufacturing Group",
];

const COMPANIES_INDIA = [
  "Bharat Extrusion Pvt Ltd",
  "Ganges Machine Tools",
  "Deccan Spares & Components",
  "Northwind Industrial Pvt Ltd",
  "Kaveri Engineering Works",
  "Himalaya Pipe Systems",
  "Konkan Fabrication Co.",
  "Vindhya Precision Parts",
];

const CITIES_UAE = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain", "Dubai"];
const CITIES_INDIA = ["Mumbai", "Pune", "Chennai", "Coimbatore", "Ahmedabad", "Bengaluru", "Nagpur", "Vadodara"];

const STATUSES = ["new", "contacted", "quotation", "won", "lost"] as const;

async function seedFor(entityCode: "uae" | "india", companies: string[], cities: string[]) {
  const entity = await prisma.entity.findFirstOrThrow({ where: { code: entityCode } });

  const existingDummyCount = await prisma.lead.count({
    where: { entityId: entity.id, reference: DUMMY_DATA_REFERENCE },
  });
  if (existingDummyCount > 0) {
    console.log(
      `Skipping ${entityCode.toUpperCase()}: ${existingDummyCount} dummy lead(s) with reference ` +
        `"${DUMMY_DATA_REFERENCE}" already exist for this entity. Not creating duplicates.`,
    );
    return;
  }

  // Deterministic: the original seeded local admin (lowest id), never whichever super_admin
  // happens to be returned first by an unordered query — important now that a second admin
  // account exists in dev.local.sqlite from manual acceptance testing.
  const owner = await prisma.user.findFirstOrThrow({
    where: { role: "super_admin", active: true },
    orderBy: { id: "asc" },
  });
  const country = entityCode === "uae" ? "united arab emirates" : "india";

  const leadNumbers = await reserveLeadNumbers(companies.length);

  for (let i = 0; i < companies.length; i++) {
    const company = companies[i];
    const status = STATUSES[i % STATUSES.length];
    await prisma.lead.create({
      data: {
        entityId: entity.id,
        leadNumber: leadNumbers[i],
        customerName: `${company} Contact`,
        companyName: company,
        companyAddress: "123 Industrial Avenue",
        city: cities[i],
        state: cities[i],
        country,
        contactPerson: "Procurement Desk",
        contactPersonDesignation: "Procurement Manager",
        email: `lead-${entityCode}-${i + 1}@dummy-testron.local`,
        phone: "+00000000" + (i + 1),
        website: "",
        industryType: "Manufacturing",
        reference: DUMMY_DATA_REFERENCE,
        status,
        ownerId: owner.id,
        notes: "Synthetic dummy lead for manual browser acceptance testing. Safe to delete.",
      },
    });
  }

  console.log(`Seeded ${companies.length} dummy leads for ${entityCode.toUpperCase()}.`);
}

async function main() {
  await assertLocalDevDatabase();
  await seedFor("uae", COMPANIES_UAE, CITIES_UAE);
  await seedFor("india", COMPANIES_INDIA, CITIES_INDIA);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
