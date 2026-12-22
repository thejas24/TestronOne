import { DEFAULT_ISSUER_PROFILE } from "../quotationPdfDefaults.js";
import { buildBrandedEmail } from "./brandedEmail.js";
import { escapeHtml } from "../quotationPdf/format.js";

export const ENQUIRY_NOTIFY_EMAIL_SUBJECT = "New website enquiry in Testron CRM";

export function enquiryNotifyEmailEnabled() {
  return process.env.ENQUIRY_NOTIFY_EMAIL_ENABLED?.trim().toLowerCase() === "true";
}

/**
 * CRM-P0-DB (DB-A, item 2): the public website-enquiry route now persists a minimal
 * `Enquiry` record, not a `Lead` — there is no qualified lead, lead number, or CRM detail
 * page to link to yet (the Enquiry Inbox UI is explicitly out of scope for DB-A). This
 * notification is informational only: no CTA link, since there is nowhere to send staff
 * that exists today. A future CRM-P phase that builds the Enquiry Inbox should restore a
 * deep link here, pointed at that inbox entry.
 */
export function buildEnquiryNotifyEmail(input: {
  ownerName: string;
  customerName: string;
  companyName: string;
  email: string;
  enquiryId: number;
}) {
  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      Hello ${escapeHtml(input.ownerName)},
    </p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      A new website enquiry was received and is pending qualification (reference #${input.enquiryId}).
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
  });

  const issuer = DEFAULT_ISSUER_PROFILE;
  const text = [
    "New website enquiry",
    "",
    `Hello ${input.ownerName},`,
    "",
    `A new website enquiry (reference #${input.enquiryId}) is pending qualification.`,
    `Customer: ${input.customerName}`,
    `Company: ${input.companyName}`,
    `Email: ${input.email}`,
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
