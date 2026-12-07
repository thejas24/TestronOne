import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";

type MailAttachment = NonNullable<nodemailer.SendMailOptions["attachments"]>[number];
import { DEFAULT_ISSUER_PROFILE } from "../quotationPdfDefaults.js";
import { escapeHtml } from "../quotationPdf/format.js";

const moduleDir = dirname(fileURLToPath(import.meta.url));

export function resolveEmailAssetPath(...segments: string[]): string | null {
  const candidates = [
    join(process.cwd(), "assets", ...segments),
    join(process.cwd(), "apps/api/assets", ...segments),
    join(moduleDir, "../../assets", ...segments),
    join(moduleDir, "../../../assets", ...segments),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export const EMAIL_LOGO_CID = "testron-logo";

type BrandedEmailInput = {
  title: string;
  preheader?: string;
  bodyHtml: string;
  ctaUrl?: string;
  ctaLabel?: string;
};

type BrandedEmailResult = {
  html: string;
  text: string;
  attachments: MailAttachment[];
};

function emailLogoAttachment(): MailAttachment[] {
  const pngPath = resolveEmailAssetPath("images", "testron-logo-email.png");
  if (pngPath) {
    return [
      {
        filename: "testron-logo.png",
        path: pngPath,
        cid: EMAIL_LOGO_CID,
        contentDisposition: "inline",
      },
    ];
  }

  const svgPath = resolveEmailAssetPath("images", "testron-logo.svg");
  if (svgPath) {
    return [
      {
        filename: "testron-logo.svg",
        path: svgPath,
        cid: EMAIL_LOGO_CID,
        contentDisposition: "inline",
        contentType: "image/svg+xml",
      },
    ];
  }

  return [];
}

function logoHeaderHtml(): string {
  const hasLogo =
    resolveEmailAssetPath("images", "testron-logo-email.png") ||
    resolveEmailAssetPath("images", "testron-logo.svg");
  if (hasLogo) {
    return `<img src="cid:${EMAIL_LOGO_CID}" alt="Testron" width="120" style="display:block;margin:0 auto;height:auto;" />`;
  }
  return `<div style="font-size:20px;font-weight:600;color:#F8FAFC;text-align:center;">Testron CRM</div>`;
}

export function buildBrandedEmail(input: BrandedEmailInput): BrandedEmailResult {
  const issuer = DEFAULT_ISSUER_PROFILE;
  const title = escapeHtml(input.title);
  const preheader = escapeHtml(input.preheader ?? input.title);
  const ctaUrl = input.ctaUrl ? escapeHtml(input.ctaUrl) : "";
  const ctaLabel = escapeHtml(input.ctaLabel ?? "Open Testron CRM");

  const ctaBlock =
    input.ctaUrl
      ? `<p style="margin:28px 0 0;text-align:center;">
          <a href="${ctaUrl}" style="display:inline-block;background:#00AEEF;color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none;padding:12px 28px;border-radius:9999px;">
            ${ctaLabel}
          </a>
        </p>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:#F1F5F9;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#334155;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
            <tr>
              <td style="background:#0A0A0A;padding:24px 32px;text-align:center;">
                ${logoHeaderHtml()}
              </td>
            </tr>
            <tr>
              <td style="height:3px;background:#00AEEF;line-height:3px;font-size:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="background:#FFFFFF;padding:8px 32px 0;text-align:center;">
                <p style="margin:0;font-size:12px;color:#64748B;">Testron CRM · Engineering Precision</p>
              </td>
            </tr>
            <tr>
              <td style="background:#FFFFFF;padding:24px 32px 32px;">
                <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#0A0A0A;">${title}</h1>
                ${input.bodyHtml}
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="background:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
                <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#64748B;">
                  ${escapeHtml(issuer.issuerLegalName)} · ${escapeHtml(issuer.website)}
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">
                  Support: ${escapeHtml(issuer.billingEmail)}
                </p>
                <p style="margin:12px 0 0;font-size:11px;line-height:1.5;color:#94A3B8;">
                  If you did not request this message, contact your administrator.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines = [
    input.title,
    "",
    stripHtmlToText(input.bodyHtml),
    input.ctaUrl ? `${input.ctaLabel ?? "Open Testron CRM"}: ${input.ctaUrl}` : "",
    "",
    issuer.issuerLegalName,
    issuer.website,
    `Support: ${issuer.billingEmail}`,
    "",
    "If you did not request this message, contact your administrator.",
  ].filter((line, index, all) => line !== "" || (index > 0 && all[index - 1] !== ""));

  return {
    html,
    text: textLines.join("\n"),
    attachments: emailLogoAttachment(),
  };
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
