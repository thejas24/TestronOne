import { prisma } from "../lib/prisma.js";
import { sendMail, smtpConfigured } from "../lib/mailer.js";
import { appTimezone, isDueOrOverdueAt } from "../lib/reminderBuckets.js";
import { zonedDateKey } from "../lib/zonedDate.js";

const TERMINAL = ["won", "lost"] as const;

type DigestOwner = {
  id: number;
  name: string;
  email: string;
};

type DigestEntity = {
  id: number;
  code: string;
  name: string;
};

type DigestLead = {
  id: number;
  customerName: string;
  companyName: string;
  nextFollowUpAt: Date | null;
  owner: DigestOwner;
  entity: DigestEntity;
};

function emailEnabled() {
  return process.env.REMINDERS_EMAIL_ENABLED === "true";
}

function webOrigin() {
  return (process.env.WEB_ORIGIN ?? "http://localhost:5173").replace(/\/$/, "");
}

function formatDue(value: Date | null) {
  if (!value) {
    return "no date";
  }
  return value.toLocaleString();
}

async function sendOwnerDigest(owner: DigestOwner, entity: DigestEntity, leads: DigestLead[]) {
  const lines = leads.map(
    (lead) =>
      `- ${lead.customerName} (${lead.companyName}) — due ${formatDue(lead.nextFollowUpAt)}\n  ${webOrigin()}/leads/${lead.id}`,
  );

  const entityLabel = entity.name.trim() || entity.code.toUpperCase();

  await sendMail({
    to: owner.email,
    subject: `[${entityLabel}] You have ${leads.length} follow-up(s) due`,
    text: `Hello ${owner.name},\n\nYou have ${leads.length} follow-up(s) due or overdue for ${entityLabel}:\n\n${lines.join("\n")}\n\nView all reminders: ${webOrigin()}/reminders\n`,
    html: `<p>Hello ${owner.name},</p><p>You have ${leads.length} follow-up(s) due or overdue for <strong>${entityLabel}</strong>.</p><pre>${lines.join("\n")}</pre><p><a href="${webOrigin()}/reminders">View all reminders</a></p>`,
  });
}

export async function sendFollowUpReminders(options: { dryRun: boolean }) {
  const timezone = appTimezone();
  const now = new Date();
  const candidates = await prisma.lead.findMany({
    where: {
      nextFollowUpAt: { not: null },
      status: { notIn: [...TERMINAL] },
    },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      entity: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ ownerId: "asc" }, { entityId: "asc" }, { nextFollowUpAt: "asc" }],
  });
  const leads = candidates.filter(
    (lead) => lead.nextFollowUpAt && isDueOrOverdueAt(lead.nextFollowUpAt, now, timezone),
  );

  if (leads.length === 0) {
    console.log("No due or overdue follow-ups found.");
    return;
  }

  const grouped = new Map<string, DigestLead[]>();
  for (const lead of leads) {
    const key = `${lead.owner.id}:${lead.entity.id}`;
    const existing = grouped.get(key) ?? [];
    existing.push(lead);
    grouped.set(key, existing);
  }

  const enabled = emailEnabled();
  const canSend = enabled && smtpConfigured() && !options.dryRun;
  const sentOn = zonedDateKey(now, timezone);

  for (const ownerLeads of grouped.values()) {
    const owner = ownerLeads[0]?.owner;
    const entity = ownerLeads[0]?.entity;
    if (!owner || !entity) {
      continue;
    }
    console.log(
      `Owner ${owner.email} (${entity.code}): ${ownerLeads.length} due/overdue lead(s)`,
    );

    if (options.dryRun || !canSend) {
      continue;
    }

    const alreadySent = await prisma.reminderDigestSend.findUnique({
      where: {
        sentOn_ownerId_entityId: {
          sentOn,
          ownerId: owner.id,
          entityId: entity.id,
        },
      },
    });
    if (alreadySent) {
      console.log(`Skipping duplicate digest for ${owner.email} (${entity.code}) on ${sentOn}`);
      continue;
    }

    await sendOwnerDigest(owner, entity, ownerLeads);
    await prisma.reminderDigestSend.create({
      data: {
        sentOn,
        ownerId: owner.id,
        entityId: entity.id,
        leadCount: ownerLeads.length,
      },
    });
  }

  if (options.dryRun) {
    console.log("Dry run: no email sent.");
    return;
  }

  if (!enabled) {
    console.log("Email reminders are disabled (REMINDERS_EMAIL_ENABLED=false).");
    return;
  }

  if (!smtpConfigured()) {
    console.log("Email reminders are enabled but SMTP_HOST is not set. Nothing sent.");
  }
}
