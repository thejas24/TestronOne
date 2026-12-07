import { buildLeadNumber, leadSequenceKey } from "./leadNumber.js";
import { prisma } from "./prisma.js";
import { processTimezone } from "./reminderBuckets.js";
import { zonedYmd } from "./zonedDate.js";

/**
 * Give leads that predate Phase 17 a number, in creation order, using each
 * lead's own creation year and month.
 *
 * Self-guarding: once every lead has a number this finds nothing and returns.
 * The per-year counter is advanced by the number of rows it fills, so numbers
 * issued afterwards continue from the right place.
 */
export async function migrateLeadNumbers() {
  const unnumbered = await prisma.$queryRaw<Array<{ id: number; createdAt: Date | string }>>`
    SELECT id, createdAt FROM Lead WHERE leadNumber IS NULL ORDER BY id ASC
  `;

  if (unnumbered.length === 0) {
    return;
  }

  const timeZone = processTimezone();
  const byYear = new Map<number, Array<{ id: number; month: number }>>();
  for (const lead of unnumbered) {
    const createdAt =
      lead.createdAt instanceof Date ? lead.createdAt : new Date(lead.createdAt);
    const { year, month } = zonedYmd(createdAt, timeZone);
    const bucket = byYear.get(year) ?? [];
    bucket.push({ id: lead.id, month });
    byYear.set(year, bucket);
  }

  for (const [year, leads] of Array.from(byYear.entries())) {
    const key = leadSequenceKey(year);
    const counter = await prisma.numberSequence.upsert({
      where: { key },
      create: { key, value: leads.length },
      update: { value: { increment: leads.length } },
    });

    let sequence = counter.value - leads.length + 1;
    for (const lead of leads) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { leadNumber: buildLeadNumber(year, lead.month, sequence) },
      });
      sequence += 1;
    }
  }

  console.log(`Assigned lead numbers to ${unnumbered.length} existing lead(s)`);
}
