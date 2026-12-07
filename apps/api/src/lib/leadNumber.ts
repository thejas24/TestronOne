const PREFIX = "TE-";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Counter key for a calendar year. The sequence resets when the year rolls over. */
export function leadSequenceKey(year: number): string {
  return `LD-${year}`;
}

/**
 * TE-20260801: prefix, year, 2-digit month of creation, then the year's running
 * sequence. The sequence widens past 99 (TE-202611105); year and month stay
 * fixed width so the number can still be read back unambiguously.
 */
export function buildLeadNumber(year: number, month: number, sequence: number): string {
  return `${PREFIX}${year}${pad2(month)}${pad2(sequence)}`;
}

/** TE-QTN-20260801-01 from lead TE-20260801 and revision 1 */
export function buildQuotationNumber(leadNumber: string, revision: number): string {
  const core = leadNumber.startsWith(PREFIX) ? leadNumber.slice(PREFIX.length) : leadNumber;
  return `TE-QTN-${core}-${pad2(revision)}`;
}
