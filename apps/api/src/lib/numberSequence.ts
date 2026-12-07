import { buildLeadNumber, leadSequenceKey } from "./leadNumber.js";
import { prisma } from "./prisma.js";
import { processTimezone } from "./reminderBuckets.js";
import { zonedYmd } from "./zonedDate.js";

/**
 * Reserve `count` consecutive lead numbers for the year `now` falls in.
 *
 * A stored counter rather than max(existing) + 1, so deleting the most recent
 * lead never hands its number to the next one. Numbers are consumed even if the
 * caller then fails to insert, which is the trade we want: a gap is harmless, a
 * duplicate is not.
 */
export async function reserveLeadNumbers(count: number, now = new Date()): Promise<string[]> {
  if (count <= 0) {
    return [];
  }

  const { year, month } = zonedYmd(now, processTimezone());
  const key = leadSequenceKey(year);

  const counter = await prisma.numberSequence.upsert({
    where: { key },
    create: { key, value: count },
    update: { value: { increment: count } },
  });

  const last = counter.value;
  const first = last - count + 1;
  return Array.from({ length: count }, (_, index) => buildLeadNumber(year, month, first + index));
}

/** Reserve a single lead number. */
export async function reserveLeadNumber(now = new Date()): Promise<string> {
  const [number] = await reserveLeadNumbers(1, now);
  return number;
}
