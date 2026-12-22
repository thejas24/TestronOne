import { randomInt } from "node:crypto";

// SPEC-0002-ADD-003 (G3): server-generated temporary passwords. Ambiguous characters
// (0/O, 1/l/I) are left out so a password read aloud or copied by hand is not misread.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const DIGIT = "23456789";
const ALL = UPPER + LOWER + DIGIT;

function pick(set: string) {
  return set[randomInt(set.length)] as string;
}

/** 14 characters with at least one upper-case letter, one lower-case letter and one digit. */
export function generateTemporaryPassword(length = 14): string {
  const chars = [pick(UPPER), pick(LOWER), pick(DIGIT)];
  while (chars.length < length) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }
  return chars.join("");
}
