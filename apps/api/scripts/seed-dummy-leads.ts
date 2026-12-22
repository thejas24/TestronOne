import { PrismaClient } from "@prisma/client";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";
import { reserveLeadNumbers } from "../src/lib/numberSequence.js";

const prisma = new PrismaClient();

const DUMMY_DATA_REFERENCE = "manual-acceptance-dummy-data";

/**
 * DB-C02.7: dev.local.sqlite is environment A-LEGACY-ACTIVE in the environment registry
 * (apps/api/prisma/environmentRegistry.cjs) — the current active local dev database
 * (write=true), distinct from the frozen environment-A preserved historical/verification
 * databases it must never be aliased with. This script is superseded by the owner-approved
 * Company-centric model (it creates Leads directly, bypassing the now-mandatory Company
 * association) and is kept for recovery/reference only; it still refuses to run against
 * anything but that one database, by PRAGMA identity (devScriptDatabaseGuard.ts), not by an
 * environment-variable override that could simply be left on. See seed-local-dev.ts /
 * seed-dummy-products.ts / update-dummy-products.ts for the same pattern.
 */
async function assertLocalDevDatabase(): Promise<void> {
  await assertConnectedToLegacyActiveDevDatabase(prisma);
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
