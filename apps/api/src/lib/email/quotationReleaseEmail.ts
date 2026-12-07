import { DEFAULT_ISSUER_PROFILE } from "../quotationPdfDefaults.js";
import { buildBrandedEmail } from "./brandedEmail.js";
import { escapeHtml } from "../quotationPdf/format.js";

export const QUOTATION_RELEASE_EMAIL_SUBJECT = "Your quotation from Testron Engineering";

export function quotationReleaseEmailEnabled() {
  return process.env.QUOTATION_RELEASE_EMAIL_ENABLED?.trim().toLowerCase() === "true";
}

export function buildQuotationReleaseEmail(input: {
  customerName: string;
  quotationNumber: string;
  companyName: string;
}) {
  const safeCustomer = escapeHtml(input.customerName);
  const safeCompany = escapeHtml(input.companyName);
  const safeNumber = escapeHtml(input.quotationNumber);
  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      Hello ${safeCustomer},
    </p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      Please find attached quotation <strong>${safeNumber}</strong> for ${safeCompany}.
    </p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748B;">
      If you have questions, reply to this email or contact us using the details below.
    </p>`;

  const branded = buildBrandedEmail({
    title: "Quotation attached",
    preheader: `Quotation ${input.quotationNumber} from Testron Engineering`,
    bodyHtml,
  });

  const issuer = DEFAULT_ISSUER_PROFILE;
  const text = [
    "Quotation attached",
    "",
    `Hello ${input.customerName},`,
    "",
    `Please find attached quotation ${input.quotationNumber} for ${input.companyName}.`,
    "",
    issuer.issuerLegalName,
    issuer.website,
    `Support: ${issuer.billingEmail}`,
  ].join("\n");

  return {
    subject: QUOTATION_RELEASE_EMAIL_SUBJECT,
    html: branded.html,
    text,
    attachments: branded.attachments,
  };
}
