import { DEFAULT_ISSUER_PROFILE } from "../quotationPdfDefaults.js";
import { buildBrandedEmail } from "./brandedEmail.js";
import { escapeHtml } from "../quotationPdf/format.js";

export const FORGOT_PASSWORD_EMAIL_SUBJECT = "Testron CRM — your temporary password";

export function buildForgotPasswordEmail(input: {
  name: string;
  tempPassword: string;
  loginUrl: string;
}) {
  const issuer = DEFAULT_ISSUER_PROFILE;
  const safeName = escapeHtml(input.name);
  const safePassword = escapeHtml(input.tempPassword);
  const bodyHtml = `
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      Hello ${safeName},
    </p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
      A temporary password was created for your Testron CRM account. Sign in and choose a new password on your Profile page.
    </p>
    <div style="margin:0 0 16px;padding:16px 20px;background:#F8FAFC;border:1px solid rgba(0,174,239,0.3);border-radius:8px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#64748B;text-transform:uppercase;letter-spacing:0.04em;">
        Temporary password
      </p>
      <p style="margin:0;font-family:Consolas,Monaco,monospace;font-size:18px;line-height:1.4;color:#0A0A0A;letter-spacing:0.06em;">
        ${safePassword}
      </p>
    </div>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748B;">
      Do not forward this email. Anyone with this password can access your CRM account until you change it.
    </p>`;

  const branded = buildBrandedEmail({
    title: "Your temporary password",
    preheader: "Use this temporary password to sign in to Testron CRM",
    bodyHtml,
    ctaUrl: input.loginUrl,
    ctaLabel: "Sign in to CRM",
  });

  const text = [
    "Your temporary password",
    "",
    `Hello ${input.name},`,
    "",
    "A temporary password was created for your Testron CRM account. Sign in and choose a new password on your Profile page.",
    "",
    `Temporary password: ${input.tempPassword}`,
    "",
    "Do not forward this email. Anyone with this password can access your CRM account until you change it.",
    "",
    `Sign in to CRM: ${input.loginUrl}`,
    "",
    issuer.issuerLegalName,
    issuer.website,
    `Support: ${issuer.billingEmail}`,
    "",
    "If you did not request this message, contact your administrator.",
  ].join("\n");

  return {
    subject: FORGOT_PASSWORD_EMAIL_SUBJECT,
    html: branded.html,
    text,
    attachments: branded.attachments,
  };
}
