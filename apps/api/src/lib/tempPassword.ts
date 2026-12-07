import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

export function generateTempPassword(length = 12) {
  let value = "";
  for (let i = 0; i < length; i += 1) {
    value += ALPHABET.charAt(randomInt(ALPHABET.length));
  }
  return value;
}
