import { Router } from "express";
import {
  isReminderFilter,
  type PublicUser,
  type ReminderFilter,
} from "@testron/shared";
import { fieldError } from "../lib/http.js";
import { leadListInclude, visibleLeadWhere } from "../lib/leadAccess.js";
import { prisma } from "../lib/prisma.js";
import {
  classifyFollowUp,
  countFollowUpBuckets,
  isValidTimeZone,
  matchesReminderFilter,
  processTimezone,
} from "../lib/reminderBuckets.js";
import { listExpiringQuotations } from "../lib/expiringQuotations.js";
import { toLead } from "../lib/toLead.js";
import { LIST_PAGE_SIZE, listPaginationMeta, parseListPage } from "../lib/listPagination.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const remindersRouter = Router();

remindersRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  requireModule("reminders"),
);

const LIST_CAP = LIST_PAGE_SIZE;
const TERMINAL = ["won", "lost"] as const;

function actor(res: import("express").Response): PublicUser {
  return res.locals.user;
}

remindersRouter.get("/", async (req, res) => {
  const filterRaw = typeof req.query.filter === "string" ? req.query.filter.trim() : "all";
  if (filterRaw && !isReminderFilter(filterRaw)) {
    fieldError(res, "filter", "Invalid filter");
    return;
  }
  const filter: ReminderFilter = isReminderFilter(filterRaw) ? filterRaw : "all";

  const timezoneRaw = typeof req.query.timezone === "string" ? req.query.timezone.trim() : "";
  const timezone = timezoneRaw || processTimezone();
  if (!isValidTimeZone(timezone)) {
    fieldError(res, "timezone", "Invalid timezone");
    return;
  }

  const pageRaw = parseListPage(req.query.page);
  if (pageRaw === "invalid") {
    fieldError(res, "page", "Invalid page");
    return;
  }
  const skip = (pageRaw - 1) * LIST_CAP;

  const user = actor(res);
  const where = {
    ...visibleLeadWhere(user, res.locals.entityId as number),
    nextFollowUpAt: { not: null },
    status: { notIn: [...TERMINAL] },
  };
  const now = new Date();
  const followUpRows = await prisma.lead.findMany({
    where,
    select: { id: true, nextFollowUpAt: true },
    orderBy: { nextFollowUpAt: "asc" },
  });

  const counts = countFollowUpBuckets(followUpRows, now, timezone);
  const expiring = await listExpiringQuotations(user, res.locals.entityId as number, now);
  counts.expiringQuotes = expiring.expiringSoon;
  counts.expiredQuotes = expiring.expired;
  const matchingIds: number[] = [];

  for (const row of followUpRows) {
    if (!row.nextFollowUpAt) {
      continue;
    }
    const bucket = classifyFollowUp(row.nextFollowUpAt, now, timezone);
    if (matchesReminderFilter(bucket, filter)) {
      matchingIds.push(row.id);
    }
  }

  const total = matchingIds.length;
  const pageIds = matchingIds.slice(skip, skip + LIST_CAP);
  const leads =
    pageIds.length > 0
      ? await prisma.lead.findMany({
          where: { id: { in: pageIds } },
          include: leadListInclude(user.id),
        })
      : [];
  const leadsById = new Map(leads.map((lead) => [lead.id, lead]));
  const reminders = pageIds
    .map((id) => leadsById.get(id))
    .filter((lead): lead is NonNullable<typeof lead> => lead !== undefined)
    .map(toLead);

  res.json({
    filter,
    counts,
    reminders,
    expiringQuotations: expiring.items,
    ...listPaginationMeta(total, pageRaw),
  });
});
