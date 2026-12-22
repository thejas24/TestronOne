import nodemailer from "nodemailer";
import { ENVIRONMENTS } from "./environmentRegistryAccess.js";
import { getValidatedEnvironmentId } from "./validatedEnvironment.js";

type MailAttachment = NonNullable<nodemailer.SendMailOptions["attachments"]>[number];

/**
 * DB-C04 final evidence closure §3 — the prior two-flag check (`NODE_ENV === "production"` AND
 * `EXTERNAL_DELIVERY_AUTHORIZED === "true"`) was still, as the owner's review correctly
 * identified, nothing more than two ordinary caller-controlled environment variables ANDed
 * together — either could be set by any `.env` file, shell, or Vitest config, independent of
 * anything the application itself has actually verified. Real external delivery is now gated
 * instead by the SAME positively-validated environment identity `runStartupDatabaseGate()`
 * establishes at process startup (see validatedEnvironment.ts): this returns true only if (a)
 * this process has a validated environment id at all (never true inside an ordinary test, which
 * never calls `runStartupDatabaseGate()`), and (b) that environment's own registry entry
 * (`environmentRegistry.cjs`) explicitly declares `permissions.externalDelivery === true`. No
 * environment defined today sets that — including "G", the still-unauthorized future production
 * placeholder — so no currently authorized local-development or disposable test environment can
 * ever satisfy this, regardless of `NODE_ENV`, feature flags, or SMTP credential presence.
 */
export function smtpConfigured() {
  const environmentId = getValidatedEnvironmentId();
  const environment = environmentId ? ENVIRONMENTS[environmentId] : undefined;
  return Boolean(
    environment?.permissions.externalDelivery === true &&
      process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim(),
  );
}

export function mailFrom() {
  return process.env.MAIL_FROM?.trim() || "Testron <noreply@localhost>";
}

function createMailTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_PORT === "465",
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
}

/**
 * DB-C04 independent-review correction (finding 6) — the registry-backed `smtpConfigured()`
 * check alone was not enough: `sendMail()` below is the actual transport/delivery boundary, and
 * it created a transport and attempted delivery unconditionally, trusting every caller to have
 * already checked `smtpConfigured()` itself. This enforces the SAME authorization at the one
 * place a transport is ever created — fail-closed, never a second environment-variable
 * override — so a caller that forgot the check (or a future caller that never knew to add it)
 * still cannot cause a transport to be constructed or a delivery attempted.
 */
export async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
}) {
  if (!smtpConfigured()) {
    throw new Error(
      "sendMail: refused (fail-closed) — this process's validated environment does not authorize real " +
        "external delivery (see smtpConfigured()/validatedEnvironment.ts). No transport was created.",
    );
  }
  const transporter = createMailTransport();
  await transporter.sendMail({
    from: mailFrom(),
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    attachments: options.attachments,
  });
}
