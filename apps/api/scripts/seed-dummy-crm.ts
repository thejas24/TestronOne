import { PrismaClient } from "@prisma/client";
import { assertConnectedToLegacyActiveDevDatabase } from "../src/lib/devScriptDatabaseGuard.js";
import { reserveLeadNumbers } from "../src/lib/numberSequence.js";

/**
 * Synthetic CRM sample data for manual acceptance of Companies, Leads and the Enquiry Inbox.
 * Dev database only (guard by PRAGMA identity). Adds an address, contacts and an industry to the
 * synthetic placeholder companies that lack them, creates leads under them (reference
 * "manual-acceptance-dummy-crm") and a mix of website enquiries (rawPayload.dummy = true).
 * Safe to run twice: it skips an entity that already has the markers.
 */
const prisma = new PrismaClient();
const LEAD_MARK = "manual-acceptance-dummy-crm";
const STATUSES = ["new", "contacted", "follow_up_scheduled", "quotation", "quotation_released", "won", "lost", "new", "contacted"] as const;
const PEOPLE = ["Ravi Menon", "Fatima Al Zaabi", "Joseph Mathew", "Aisha Khan", "Omar Haddad", "Priya Nair", "Hassan Ali", "Sunita Rao", "Karim Saeed"];
const INDUSTRIES = ["Plastics", "Packaging", "Pipes", "Steel", "Automotive"];
const PLACES = {
  uae: [["Dubai", "Dubai"], ["Abu Dhabi", "Abu Dhabi"], ["Sharjah", "Sharjah"], ["Ajman", "Ajman"]],
  india: [["Pune", "Maharashtra"], ["Chennai", "Tamil Nadu"], ["Coimbatore", "Tamil Nadu"], ["Ahmedabad", "Gujarat"]],
} as const;

async function seedEntity(code: "uae" | "india") {
  const entity = await prisma.entity.findFirstOrThrow({ where: { code } });
  const owner = await prisma.user.findFirstOrThrow({ where: { role: "super_admin", active: true }, orderBy: { id: "asc" } });
  if ((await prisma.lead.count({ where: { entityId: entity.id, reference: LEAD_MARK } })) > 0) {
    console.log(`Skipping ${code}: dummy CRM data already present.`);
    return;
  }
  const companies = await prisma.company.findMany({ where: { entityId: entity.id, archivedAt: null }, orderBy: { id: "asc" }, include: { addresses: true, contacts: true } });
  const places = PLACES[code];
  const country = code === "uae" ? "United Arab Emirates" : "India";

  let n = 0;
  for (const [i, c] of companies.entries()) {
    const [city, state] = places[i % places.length];
    if (c.addresses.length === 0) {
      await prisma.companyAddress.create({ data: { companyId: c.id, purpose: "business", isDefault: true, line1: `Plot ${10 + i}, Industrial Area`, line2: "", city, state, country, postalCode: "" } });
    }
    if (c.contacts.length === 0) {
      await prisma.companyContact.create({ data: { companyId: c.id, name: PEOPLE[i % PEOPLE.length], role: "Purchase Manager", department: "Procurement", email: `purchase@dummy-${code}-${c.id}.invalid`, phone: `+000 555 01${String(i).padStart(2, "0")}`, isPrimary: true } });
    }
    if (!c.industry) await prisma.company.update({ where: { id: c.id }, data: { industry: INDUSTRIES[i % INDUSTRIES.length], website: c.website || `https://www.dummy-${code}-${c.id}.invalid` } });
  }

  const fresh = await prisma.company.findMany({ where: { entityId: entity.id, archivedAt: null }, orderBy: { id: "asc" }, include: { addresses: { where: { isDefault: true }, take: 1 } } });
  const total = fresh.length * 2;
  const numbers = await reserveLeadNumbers(total);
  for (const [i, c] of fresh.entries()) {
    const a = c.addresses[0];
    for (let k = 0; k < 2; k++) {
      const idx = i * 2 + k;
      const status = STATUSES[idx % STATUSES.length];
      const person = PEOPLE[(idx + 3) % PEOPLE.length];
      const lead = await prisma.lead.create({
        data: {
          leadNumber: numbers[n++], entityId: entity.id, companyId: c.id, customerName: c.legalName, companyName: c.legalName,
          companyAddress: [a?.line1, a?.line2].filter(Boolean).join(", "), city: a?.city ?? "", state: a?.state ?? "", country: c.country || country,
          contactPerson: person, contactPersonDesignation: "Manager", email: `${person.toLowerCase().replace(/[^a-z]+/g, ".")}@dummy-${code}.invalid`,
          phone: `+000 555 02${String(idx).padStart(2, "0")}`, website: c.website, industryType: c.industry || "Plastics", reference: LEAD_MARK, status, ownerId: owner.id,
          notes: "Synthetic sample lead. Safe to delete.",
          ...(status === "lost" ? { lostReason: "budget" } : {}),
          ...(status === "follow_up_scheduled" ? { nextFollowUpAt: new Date(Date.now() + (3 + idx) * 86_400_000), followUpTimezone: "Asia/Dubai" } : {}),
        },
      });
      await prisma.activity.create({ data: { leadId: lead.id, type: "note", summary: "Lead created (sample data).", createdBy: owner.id } });
    }
  }

  // Website enquiries: a strong duplicate of an existing company, a near match, new names, spam-like, and one closed.
  const first = fresh[0]!;
  const e = (name: string, company: string, email: string, ctry: string, extra: Record<string, unknown> = {}) => ({
    entityId: entity.id, sourceName: name, sourceCompanyName: company, sourceEmail: email, sourcePhone: "+000 555 0300", sourceCountry: ctry,
    rawPayload: { dummy: true, name, company, email, phone: "+000 555 0300", country: ctry, message: "We are looking for an extrusion line and spare parts. Please send details.", ...extra },
  });
  const rows = [
    e("Imran Sheikh", first.legalName.replace(/ LLC$/i, " L.L.C."), "imran@dummy-enq.invalid", country),
    e("Neha Verma", `${fresh[1]?.legalName ?? "Gulf Precision"} Ltd`, "neha@dummy-enq.invalid", country),
    e("Daniel Brooks", "Northern Polymers FZE", "daniel@dummy-enq.invalid", country, { website: "northernpolymers.invalid" }),
    e("Leena Joseph", "Coastal Pipes Trading", "leena@dummy-enq.invalid", country),
    e("Win Big Now", "Prize Offers Inc", "promo@dummy-spam.invalid", country, { message: "You won a prize! Click here." }),
    e("Tarek Nasser", "Falcon Industrial Services", "tarek@dummy-enq.invalid", country),
  ];
  for (const r of rows) await prisma.enquiry.create({ data: { ...r, status: "new" } });
  await prisma.enquiry.create({ data: { ...e("Old Request", "Legacy Plastics", "old@dummy-enq.invalid", country), status: "rejected", handledBy: owner.id, handledAt: new Date(), closeReason: "not_relevant" } });
  console.log(`Seeded ${code}: ${total} leads, ${rows.length + 1} enquiries, addresses and contacts for ${companies.length} companies.`);
}

async function main() {
  await assertConnectedToLegacyActiveDevDatabase(prisma);
  await seedEntity("uae");
  await seedEntity("india");
}
main().catch((err) => { console.error(err); process.exit(1); }).finally(() => prisma.$disconnect());
