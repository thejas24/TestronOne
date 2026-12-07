import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { WEBSITE_ENQUIRY_SUMMARY_PREFIX } from "@testron/shared";
import { fieldError } from "../lib/http.js";
import { findEnquiryOwner } from "../lib/leadAccess.js";
import { resolveEntityIdFromCountry } from "../lib/entityRouting.js";
import { recordActivity } from "../lib/leadStatus.js";
import { reserveLeadNumber } from "../lib/numberSequence.js";
import { prisma } from "../lib/prisma.js";
import { buildEnquiryNotifyEmail, enquiryNotifyEmailEnabled } from "../lib/email/enquiryNotifyEmail.js";
import { sendMail, smtpConfigured } from "../lib/mailer.js";
import { notesFromPublicEnquiry, parsePublicEnquiry } from "../lib/publicEnquiry.js";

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

  const lead = await prisma.lead.create({
    data: {
      leadNumber: await reserveLeadNumber(),
      entityId,
      customerName: name,
      companyName: company,
      companyAddress: parsed.data.address,
      city: parsed.data.city,
      state: parsed.data.state,
      country: parsed.data.country,
      contactPerson: name,
      contactPersonDesignation: "",
      email: parsed.data.email,
      phone: parsed.data.phone,
      website: parsed.data.website,
      industryType: "",
      reference: "Website contact form",
      notes: notesFromPublicEnquiry(parsed.data),
      status: "new",
      ownerId: owner.id,
    },
  });

  await recordActivity({
    leadId: lead.id,
    type: "note",
    summary: WEBSITE_ENQUIRY_SUMMARY_PREFIX,
    actorId: owner.id,
  });

  if (enquiryNotifyEmailEnabled() && smtpConfigured() && owner.email.trim()) {
    const webOrigin = process.env.WEB_ORIGIN?.trim() || "http://localhost:5173";
    try {
      const email = buildEnquiryNotifyEmail({
        ownerName: owner.name,
        customerName: name,
        companyName: company,
        email: parsed.data.email,
        leadNumber: lead.leadNumber,
        crmUrl: `${webOrigin.replace(/\/$/, "")}/leads/${lead.id}`,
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

  res.status(201).json({ ok: true, leadId: lead.id });
});
