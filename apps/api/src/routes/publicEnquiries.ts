import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { fieldError } from "../lib/http.js";
import { findEnquiryOwner } from "../lib/leadAccess.js";
import { resolveEntityIdFromCountry } from "../lib/entityRouting.js";
import { prisma } from "../lib/prisma.js";
import { buildEnquiryNotifyEmail, enquiryNotifyEmailEnabled } from "../lib/email/enquiryNotifyEmail.js";
import { sendMail, smtpConfigured } from "../lib/mailer.js";
import { parsePublicEnquiry } from "../lib/publicEnquiry.js";

export const publicEnquiriesRouter = Router();

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: { error: "Too many requests. Try again later." },
});

function enquirySecret() {
  return process.env.ENQUIRY_SECRET?.trim() ?? "";
}

function secretsMatch(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

publicEnquiriesRouter.post("/enquiries", enquiryLimiter, async (req, res) => {
  const expected = enquirySecret();
  if (!expected) {
    res.status(503).json({ error: "Enquiry ingest is not configured" });
    return;
  }

  const provided = (req.get("X-Enquiry-Secret") ?? "").trim();
  if (!secretsMatch(provided, expected)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = parsePublicEnquiry(req.body);
  if (!parsed.ok) {
    fieldError(res, parsed.field, parsed.message);
    return;
  }

  const entityId = await resolveEntityIdFromCountry(parsed.data.country);

  const owner = await findEnquiryOwner(entityId);
  if (!owner) {
    res.status(503).json({ error: "No staff configured for this entity" });
    return;
  }

  const name = parsed.data.name || parsed.data.company;
  const company = parsed.data.company || parsed.data.name;

  // CRM-P0-DB (DB-A, item 2): an unqualified public-website submission is intake only — it
  // must not create a Company-less Lead now that every qualified Lead requires a valid
  // same-entity Company (DB-level NOT NULL + composite FK). It is persisted as a minimal,
  // frozen `Enquiry` record instead; qualifying it into a Lead (choosing or creating its
  // Company) is a later CRM-P phase's own Enquiry Inbox workflow, not built here.
  const enquiry = await prisma.enquiry.create({
    data: {
      entityId,
      sourceName: name,
      sourceCompanyName: company,
      sourceEmail: parsed.data.email,
      sourcePhone: parsed.data.phone,
      sourceCountry: parsed.data.country,
      rawPayload: parsed.data,
      status: "new",
    },
  });

  if (enquiryNotifyEmailEnabled() && smtpConfigured() && owner.email.trim()) {
    try {
      const email = buildEnquiryNotifyEmail({
        ownerName: owner.name,
        customerName: name,
        companyName: company,
        email: parsed.data.email,
        enquiryId: enquiry.id,
      });
      await sendMail({
        to: owner.email,
        subject: email.subject,
        text: email.text,
        html: email.html,
        attachments: email.attachments,
      });
    } catch (cause) {
      console.warn("Enquiry notify email failed:", cause);
    }
  }

  res.status(201).json({ ok: true, enquiryId: enquiry.id });
});
