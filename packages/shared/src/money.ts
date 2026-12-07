/** Two decimal places stored as integer minor units (cents / fils / paise). */
export const MONEY_SCALE = 100;

export function roundMoney(amount: number): number {
  if (!Number.isFinite(amount)) {
    return 0;
  }
  return Math.round(amount * MONEY_SCALE) / MONEY_SCALE;
}

export function toMinor(amount: number): number {
  return Math.round(roundMoney(amount) * MONEY_SCALE);
}

export function toMinorBigInt(amount: number): bigint {
  return BigInt(toMinor(amount));
}

export function fromMinor(minor: number): number {
  return minor / MONEY_SCALE;
}

export function resolveMoney(
  floatValue: number,
  minorValue: bigint | number | null | undefined,
): number {
  if (minorValue != null) {
    return fromMinor(Number(minorValue));
  }
  return floatValue;
}
