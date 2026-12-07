import { roundMoney } from "./money.js";

export const UAE_VAT_PERCENT = 5;
export const INDIA_GST_PERCENT = 18;

export function defaultTaxPercent(entityCode: string): number {
  return entityCode === "india" ? INDIA_GST_PERCENT : UAE_VAT_PERCENT;
}

export function taxAmountFromPercent(subtotal: number, percent: number | null): number | null {
  if (percent == null || !Number.isFinite(percent) || percent < 0) {
    return null;
  }
  return roundMoney((subtotal * percent) / 100);
}

export function inferTaxPercent(subtotal: number, taxAmount: number | null): number | null {
  if (taxAmount == null || !Number.isFinite(taxAmount) || taxAmount < 0 || subtotal <= 0) {
    return null;
  }
  return roundMoney((taxAmount / subtotal) * 100);
}

export function editorTaxPercentDisplay(options: {
  issuingEntityCode: string;
  taxPercent: number | null | undefined;
  taxAmount: number | null | undefined;
  subtotal: number;
}): string {
  if (options.taxPercent != null && Number.isFinite(options.taxPercent)) {
    return String(options.taxPercent);
  }
  const inferred = inferTaxPercent(options.subtotal, options.taxAmount ?? null);
  if (inferred != null) {
    return String(inferred);
  }
  if (options.taxAmount != null && options.taxAmount > 0) {
    return "";
  }
  return String(defaultTaxPercent(options.issuingEntityCode));
}

/** Intra-state GST: half the rate as CGST and half as SGST. Amounts sum to taxAmount. */
export function indiaCgstSgstSplit(subtotal: number, percent: number, taxAmount: number) {
  const halfPercent = roundMoney(percent / 2);
  const cgstAmount = taxAmountFromPercent(subtotal, halfPercent) ?? 0;
  return {
    cgstPercent: halfPercent,
    sgstPercent: halfPercent,
    cgstAmount,
    sgstAmount: roundMoney(taxAmount - cgstAmount),
  };
}

export function isIndiaIssuingEntity(entityCode: string): boolean {
  return entityCode === "india";
}

export type QuotationCardTaxLine = {
  label: string;
  amount: number;
  detail?: boolean;
};

/** Labels for the lead quotation card. Amounts come from stored numbers. */
export function quotationCardTaxLines(options: {
  issuingEntityCode: string;
  taxPercent: number | null;
  taxAmount: number | null;
  subtotal: number;
}): QuotationCardTaxLine[] {
  const amount = options.taxAmount ?? 0;
  const percent =
    options.taxPercent != null && Number.isFinite(options.taxPercent)
      ? options.taxPercent
      : (inferTaxPercent(options.subtotal, options.taxAmount) ?? 0);
  if (isIndiaIssuingEntity(options.issuingEntityCode)) {
    const lines: QuotationCardTaxLine[] = [{ label: `GST (${percent}%)`, amount }];
    if (amount > 0 && percent > 0) {
      const split = indiaCgstSgstSplit(options.subtotal, percent, amount);
      lines.push(
        { label: `CGST (${split.cgstPercent}%)`, amount: split.cgstAmount, detail: true },
        { label: `SGST (${split.sgstPercent}%)`, amount: split.sgstAmount, detail: true },
      );
    }
    return lines;
  }
  const label = percent > 0 ? `VAT (${percent}%)` : "Tax";
  return [{ label, amount }];
}
