import { DEFAULT_ISSUER_PROFILE } from "../quotationPdfDefaults.js";
import { buildBrandedEmail } from "./brandedEmail.js";
import { escapeHtml } from "../quotationPdf/format.js";

export const ENQUIRY_NOTIFY_EMAIL_SUBJECT = "New website enquiry in Testron CRM";

export function enquiryNotifyEmailEnabled() {
  return process.env.ENQUIRY_NOTIFY_EMAIL_ENABLED?.trim().toLowerCase() === "true";
}

export function buildEnquiryNotifyEmail(input: {
  ownerName: string;
  customerName: string;
  companyName: string;
  email: string;
  leadNumber: string;
  crmUrl: string;
}) {
  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      Hello ${escapeHtml(input.ownerName)},
    </p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      A new website enquiry was assigned to you as lead <strong>${escapeHtml(input.leadNumber)}</strong>.
    </p>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;color:#334155;">
      <li>Customer: ${escapeHtml(input.customerName)}</li>
      <li>Company: ${escapeHtml(input.companyName)}</li>
      <li>Email: ${escapeHtml(input.email)}</li>
    </ul>`;

  const branded = buildBrandedEmail({
    title: "New website enquiry",
    preheader: `${input.customerName} — ${input.companyName}`,
    bodyHtml,
    ctaUrl: input.crmUrl,
    ctaLabel: "Open lead in CRM",
  });

  const issuer = DEFAULT_ISSUER_PROFILE;
  const text = [
    "New website enquiry",
    "",
    `Hello ${input.ownerName},`,
    "",
    `Lead ${input.leadNumber} was created from the website contact form.`,
    `Customer: ${input.customerName}`,
    `Company: ${input.companyName}`,
    `Email: ${input.email}`,
    "",
    `Open lead: ${input.crmUrl}`,
    "",
    issuer.issuerLegalName,
    issuer.website,
  ].join("\n");

  return {
    subject: ENQUIRY_NOTIFY_EMAIL_SUBJECT,
    html: branded.html,
    text,
    attachments: branded.attachments,
  };
}
