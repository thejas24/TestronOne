import { z } from "zod";
import { normalizeLeadWebsite } from "./leadWebsite.js";

const PHONE_PATTERN = /^[\d\s+\-().]+$/;
const LOCALE_PATTERN = /^[a-z]{2}(-[a-z]{2})?$/i;

function hasMeaningfulText(value: string): boolean {
  return /[\p{L}\p{N}]/u.test(value);
}

function optionalTrimmedText(max: number) {
  return z.string().trim().max(max).optional().default("");
}

function optionalMeaningfulText(max: number, label: string) {
  return optionalTrimmedText(max).refine((value) => value === "" || hasMeaningfulText(value), {
    message: `${label} must include letters or numbers`,
  });
}

function optionalPhone() {
  return optionalTrimmedText(40).refine(
    (value) =>
      value === "" || (value.length >= 7 && value.length <= 40 && PHONE_PATTERN.test(value)),
    { message: "Enter a valid phone number" },
  );
}

export function normalizeEnquiryWebsite(raw: string): string {
  return normalizeLeadWebsite(raw);
}

function optionalWebsite() {
  return optionalTrimmedText(255).superRefine((value, ctx) => {
    if (value === "") {
      return;
    }
    const normalized = normalizeEnquiryWebsite(value);
    if (!z.string().url().safeParse(normalized).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid website URL",
      });
    }
  });
}

function optionalLocale() {
  return optionalTrimmedText(5).refine((value) => value === "" || LOCALE_PATTERN.test(value), {
    message: "Locale must be a valid language code",
  });
}

export const publicEnquirySchema = z
  .object({
    name: optionalTrimmedText(100),
    company: optionalTrimmedText(150),
    email: z.string().trim().email("Enter a valid email address").max(255),
    phone: optionalPhone(),
    website: optionalWebsite(),
    country: optionalMeaningfulText(100, "Country"),
    state: optionalMeaningfulText(100, "State"),
    city: optionalMeaningfulText(100, "City"),
    address: optionalTrimmedText(500),
    message: optionalTrimmedText(5000),
    subject: optionalTrimmedText(200),
    locale: optionalLocale(),
  })
  .refine((data) => data.name !== "" || data.company !== "", {
    message: "Name or company is required",
    path: ["name"],
  })
  .transform((data) => ({
    ...data,
    email: data.email.toLowerCase(),
    website: data.website === "" ? "" : normalizeEnquiryWebsite(data.website),
  }));

export type PublicEnquiryInput = z.infer<typeof publicEnquirySchema>;

export type PublicEnquiryParseIssue = {
  field: string;
  message: string;
};

export function parsePublicEnquiryIssue(error: z.ZodError): PublicEnquiryParseIssue {
  const issue = error.issues[0];
  return {
    field: String(issue?.path[0] ?? "email"),
    message: issue?.message ?? "Invalid input",
  };
}

export function parsePublicEnquiry(body: unknown) {
  const parsed = publicEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false as const, ...parsePublicEnquiryIssue(parsed.error) };
  }
  return { ok: true as const, data: parsed.data };
}

export function notesFromPublicEnquiry(input: PublicEnquiryInput): string | null {
  const parts: string[] = [];
  if (input.message) {
    parts.push(input.message);
  }
  if (input.subject) {
    parts.push(`Subject: ${input.subject}`);
  }
  if (input.locale) {
    parts.push(`Locale: ${input.locale}`);
  }
  return parts.length > 0 ? parts.join("\n\n") : null;
}
