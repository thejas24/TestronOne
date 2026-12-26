import { PrismaClient } from "@prisma/client";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";

/**
 * Synthetic website enquiries for testing the Enquiry Inbox (owner request 2026-12-26).
 * Dev database only (guard by PRAGMA identity). Every enquiry is marked
 * rawPayload.dummy = true and rawPayload.batch = BATCH; emails use the .invalid domain, phones
 * the +000 555 range. Safe to run twice: an entity that already has the batch is skipped.
 * A fixed seed makes the "random" mix the same on every run.
 */
const prisma = new PrismaClient();
const BATCH = "sample-enquiries-20261226";

let seed = 20261226;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

const FIRST = ["Arjun", "Meera", "Khalid", "Sara", "Vikram", "Noura", "Rahul", "Lina", "Suresh", "Yousef", "Anita", "Faisal", "Deepak", "Mariam", "Ganesh", "Rania"];
const LAST = ["Iyer", "Al Mansoori", "Patel", "Haddad", "Reddy", "Al Suwaidi", "Kulkarni", "Nasser", "Pillai", "Farouk", "Desai", "Rahman"];
const COMPANY_A = ["Apex", "Sunrise", "Orbit", "Crescent", "Vertex", "Lotus", "Pioneer", "Horizon", "Summit", "Marina", "Trident", "Coral"];
const COMPANY_B = ["Polymers", "Plastics", "Pipes & Profiles", "Packaging", "Cables", "Compounds", "Masterbatch", "Recycling", "Films", "Extrusions"];
const SUFFIX = { india: ["Pvt Ltd", "Industries", "LLP", "Enterprises"], uae: ["LLC", "FZE", "FZCO", "Trading LLC"] } as const;
const PLACES = {
  india: [["Pune", "Maharashtra"], ["Ahmedabad", "Gujarat"], ["Chennai", "Tamil Nadu"], ["Coimbatore", "Tamil Nadu"], ["Hyderabad", "Telangana"], ["Vadodara", "Gujarat"], ["Bengaluru", "Karnataka"]],
  uae: [["Dubai", "Dubai"], ["Sharjah", "Sharjah"], ["Ajman", "Ajman"], ["Abu Dhabi", "Abu Dhabi"], ["Ras Al Khaimah", "Ras Al Khaimah"]],
} as const;
const ASKS: ReadonlyArray<[string, string]> = [
  ["Twin screw extruder", "We need a co-rotating twin screw extruder for PP compounding, about 300 kg/h. Please send a quotation with delivery time."],
  ["Masterbatch line", "Looking for a complete colour masterbatch line, 150-200 kg/h, with strand pelletizer."],
  ["Screw elements", "Please quote screw elements and a spare shaft for our 52 mm twin screw extruder. Drawings can be shared."],
  ["Barrel replacement", "Two barrels of our extruder are worn. We need replacement barrels with bimetallic liners."],
  ["Service visit", "Our extruder shows high torque and vibration. Can your engineer visit for inspection and service?"],
  ["Gearbox overhaul", "Gearbox overhaul required for twin screw extruder. Please advise the process and cost."],
  ["Process trial", "We want to run a trial of a new filled compound (40% talc) before buying a line. Do you offer process development?"],
  ["Recycling line", "Interested in a PET / PP recycling and pelletizing line. Please share models and budget price."],
  ["Spare parts", "Need heaters, thermocouples and a die plate for our existing line. List attached on request."],
  ["Upgrade", "We want to increase output of our 40 mm extruder. Can the L/D be extended and the motor upgraded?"],
  ["Lab extruder", "Require a small lab-scale twin screw extruder for R&D, 5-10 kg/h."],
  ["Pelletizer", "Please quote an underwater pelletizer for our compounding line."],
];

async function seedEntity(code: "india" | "uae") {
  const entity = await prisma.entity.findFirstOrThrow({ where: { code } });
  const existing = await prisma.enquiry.findMany({ where: { entityId: entity.id }, select: { rawPayload: true } });
  if (existing.some((e) => (e.rawPayload as { batch?: string } | null)?.batch === BATCH)) {
    console.log(`Skipping ${code}: sample enquiries already present.`);
    return;
  }
  const owner = await prisma.user.findFirstOrThrow({ where: { role: "super_admin", active: true }, orderBy: { id: "asc" } });
  const country = code === "uae" ? "United Arab Emirates" : "India";
  const DAY = 86_400_000;
  let made = 0;
  for (let i = 0; i < 12; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const company = `${pick(COMPANY_A)} ${pick(COMPANY_B)} ${pick(SUFFIX[code])}`;
    const [city, state] = pick(PLACES[code]);
    const [subject, message] = ASKS[i % ASKS.length]!;
    const slug = company.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
    const email = `${name.toLowerCase().split(" ")[0]}@${slug}.invalid`;
    const phone = `+000 555 04${String(i).padStart(2, "0")}`;
    const submittedAt = new Date(Date.now() - Math.floor(rand() * 21 + 1) * DAY - Math.floor(rand() * 8) * 3_600_000);
    // Mix: most new, a few assigned, a few contacted, one rejected as not relevant.
    const kind = i < 7 ? "new" : i < 9 ? "assigned" : i < 11 ? "contacted" : "rejected";
    await prisma.enquiry.create({
      data: {
        entityId: entity.id,
        sourceName: name, sourceCompanyName: company, sourceEmail: email, sourcePhone: phone, sourceCountry: country,
        rawPayload: { dummy: true, batch: BATCH, name, company, email, phone, website: "", country, state, city, address: `Plot ${Math.floor(rand() * 90) + 10}, Industrial Area, ${city}`, subject, message, locale: "en" },
        submittedAt, createdAt: submittedAt,
        status: kind === "rejected" ? "rejected" : "new",
        ...(kind === "assigned" || kind === "contacted" ? { assignedTo: owner.id } : {}),
        ...(kind === "contacted" ? { contactedAt: new Date(submittedAt.getTime() + DAY), contactedBy: owner.id, contactNote: "Called; customer will share drawings (sample data)." } : {}),
        ...(kind === "rejected" ? { handledBy: owner.id, handledAt: new Date(submittedAt.getTime() + DAY), closeReason: "not_relevant" } : {}),
      },
    });
    made++;
  }
  console.log(`Seeded ${code}: ${made} sample enquiries.`);
}

async function main() {
  await assertConnectedToLegacyActiveDevDatabase(prisma);
  await seedEntity("india");
  await seedEntity("uae");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
