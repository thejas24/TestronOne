import { Router, type Response } from "express";
import {
  EDIT_KIND_LABELS,
  isEditKind,
  isReportTab,
  type PublicUser,
  type ReportSummary,
  type ReportTab,
} from "@testron/shared";
import { toCsv } from "../lib/csvSanitize.js";
import { allEditAuditRows, flattenChanges, listEditAudit } from "../lib/editAudit.js";
import { fieldError } from "../lib/http.js";
import { reportSummary, resolveReportOwnerId, type ReportQuery } from "../lib/leadReports.js";
import { isYmd, resolveTimezone } from "../lib/zonedDate.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireEntity } from "../middleware/requireEntity.js";
import { requireModule } from "../middleware/requireModule.js";
import { requireFreshPassword } from "../middleware/requireFreshPassword.js";
import { requireRole } from "../middleware/requireRole.js";

export const reportsRouter = Router();

reportsRouter.use(
  requireAuth,
  requireFreshPassword,
  requireRole("admin", "sales", "super_admin"),
  requireEntity,
  requireModule("reports"),
);

function activeEntityId(res: Response): number {
  return res.locals.entityId as number;
}

function actor(res: Response): PublicUser {
  return res.locals.user;
}

function optionalYmd(value: unknown, field: string, res: Response): string | null | "invalid" {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const trimmed = value.trim();
  if (!isYmd(trimmed)) {
    fieldError(res, field, "Use YYYY-MM-DD");
    return "invalid";
  }
  return trimmed;
}

function sendCsv(res: Response, filename: string, rows: Array<Array<string | number | null | undefined>>) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(toCsv(rows));
}

async function parseReportQuery(req: import("express").Request, res: Response): Promise<ReportQuery | null> {
  const timezone = resolveTimezone(typeof req.query.timezone === "string" ? req.query.timezone : undefined);
  if (!timezone) {
    fieldError(res, "timezone", "Invalid timezone");
    return null;
  }
  const createdFrom = optionalYmd(req.query.createdFrom, "createdFrom", res);
  if (createdFrom === "invalid") {
    return null;
  }
  const createdTo = optionalYmd(req.query.createdTo, "createdTo", res);
  if (createdTo === "invalid") {
    return null;
  }
  const ownerRaw = typeof req.query.ownerId === "string" ? req.query.ownerId.trim() : "";
  const ownerId = await resolveReportOwnerId(actor(res), activeEntityId(res), ownerRaw);
  if (ownerId === "invalid") {
    fieldError(res, "ownerId", "Invalid owner");
    return null;
  }
  return { createdFrom, createdTo, ownerId, timezone };
}

function csvStamp() {
  return new Date().toISOString().replaceAll(":", "").replaceAll(".", "").slice(0, 15);
}

function rowsForTab(tab: ReportTab, summary: ReportSummary): Array<Array<string | number>> {
  if (tab === "pipeline") {
    const total = Math.max(1, summary.pipeline.total);
    const rows: Array<Array<string | number>> = [["Status", "Count", "Percentage"]];
    for (const row of summary.pipeline.byStatus) {
      rows.push([row.label, row.count, Math.round((row.count / total) * 1000) / 10]);
    }
    rows.push([]);
    rows.push(["New in range (cohort)", summary.pipeline.newInRange]);
    rows.push(["Won in range (cohort)", summary.pipeline.wonInRange]);
    rows.push(["Lost in range (cohort)", summary.pipeline.lostInRange]);
    rows.push(["Won closed in range", summary.pipeline.wonClosedInRange]);
    rows.push(["Lost closed in range", summary.pipeline.lostClosedInRange]);
    rows.push([]);
    rows.push(["Open pipeline value", summary.pipelineValue.openPipelineValue]);
    rows.push(["Weighted forecast", summary.pipelineValue.weightedForecast]);
    rows.push([]);
    rows.push(["Status", "Leads", "Total value", "Weighted value"]);
    for (const row of summary.pipelineValue.byStatus) {
      rows.push([row.label, row.leadCount, row.totalValue, row.weightedValue]);
    }
    return rows;
  }
  if (tab === "follow_up_health") {
    const rows: Array<Array<string | number>> = [["Owner", "Overdue", "Due Today", "Upcoming"]];
    for (const row of summary.followUpHealth) {
      rows.push([row.ownerName, row.overdue, row.dueToday, row.upcoming]);
    }
    return rows;
  }
  if (tab === "sales_performance") {
    const rows: Array<Array<string | number>> = [["Rep", "Leads Created", "Activities", "Won (cohort)", "Won closed", "Conversion %"]];
    for (const row of summary.salesPerformance) {
      rows.push([
        row.ownerName,
        row.leadsCreated,
        row.activitiesLogged,
        row.wonCount,
        row.wonClosedCount,
        row.conversionRate,
      ]);
    }
    return rows;
  }
  if (tab === "activity_volume") {
    const rows: Array<Array<string | number>> = [["Activity Type", "Count"]];
    for (const row of summary.activityVolume.byType) {
      rows.push([row.label, row.count]);
    }
    rows.push([]);
    rows.push(["Period", "Count"]);
    for (const row of summary.activityVolume.byPeriod) {
      rows.push([row.period, row.count]);
    }
    return rows;
  }
  const rows: Array<Array<string | number>> = [["Reference", "Count", "Percentage"]];
  for (const row of summary.leadSources) {
    rows.push([row.reference, row.count, row.percentage]);
  }
  return rows;
}

reportsRouter.get("/edit-audit/export", requireRole("admin", "super_admin"), async (req, res) => {
  const timezone = resolveTimezone(typeof req.query.timezone === "string" ? req.query.timezone : undefined);
  if (!timezone) {
    fieldError(res, "timezone", "Invalid timezone");
    return;
  }
  const editedFrom = optionalYmd(req.query.editedFrom, "editedFrom", res);
  if (editedFrom === "invalid") {
    return;
  }
  const editedTo = optionalYmd(req.query.editedTo, "editedTo", res);
  if (editedTo === "invalid") {
    return;
  }
  const kindRaw = typeof req.query.editKind === "string" ? req.query.editKind.trim() : "";
  if (kindRaw && !isEditKind(kindRaw)) {
    fieldError(res, "editKind", "Invalid edit type");
    return;
  }
  const editedByRaw = typeof req.query.editedBy === "string" ? req.query.editedBy.trim() : "";
  const editedBy = editedByRaw ? Number(editedByRaw) : null;
  if (editedByRaw && !Number.isInteger(editedBy)) {
    fieldError(res, "editedBy", "Invalid editor");
    return;
  }

  const logs = await allEditAuditRows({
    editedFrom,
    editedTo,
    editedBy,
    editKind: kindRaw && isEditKind(kindRaw) ? kindRaw : null,
    timezone,
  }, activeEntityId(res));

  const rows: Array<Array<string | number>> = [
    ["When", "Edited By", "Lead", "Edit Type", "What Changed", "Before", "After"],
  ];
  for (const log of logs) {
    const changes = flattenChanges(log.changes);
    const kind = isEditKind(log.editKind) ? EDIT_KIND_LABELS[log.editKind] : log.editKind;
    if (changes.length === 0) {
      rows.push([
        log.createdAt.toISOString(),
        log.editor.name,
        log.lead.companyName,
        kind,
        "",
        "",
        "",
      ]);
      continue;
    }
    for (const change of changes) {
      rows.push([
        log.createdAt.toISOString(),
        log.editor.name,
        log.lead.companyName,
        kind,
        change.field,
        change.from,
        change.to,
      ]);
    }
  }
  sendCsv(res, `edit-audit-report-${csvStamp()}.csv`, rows);
});

reportsRouter.get("/edit-audit", requireRole("admin", "super_admin"), async (req, res) => {
  const timezone = resolveTimezone(typeof req.query.timezone === "string" ? req.query.timezone : undefined);
  if (!timezone) {
    fieldError(res, "timezone", "Invalid timezone");
    return;
  }
  const editedFrom = optionalYmd(req.query.editedFrom, "editedFrom", res);
  if (editedFrom === "invalid") {
    return;
  }
  const editedTo = optionalYmd(req.query.editedTo, "editedTo", res);
  if (editedTo === "invalid") {
    return;
  }
  const kindRaw = typeof req.query.editKind === "string" ? req.query.editKind.trim() : "";
  if (kindRaw && !isEditKind(kindRaw)) {
    fieldError(res, "editKind", "Invalid edit type");
    return;
  }
  const editedByRaw = typeof req.query.editedBy === "string" ? req.query.editedBy.trim() : "";
  const editedBy = editedByRaw ? Number(editedByRaw) : null;
  if (editedByRaw && !Number.isInteger(editedBy)) {
    fieldError(res, "editedBy", "Invalid editor");
    return;
  }
  const pageRaw = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  res.json({
    audit: await listEditAudit({
      editedFrom,
      editedTo,
      editedBy,
      editKind: kindRaw && isEditKind(kindRaw) ? kindRaw : null,
      timezone,
      page,
    }, activeEntityId(res)),
  });
});

reportsRouter.get("/export/:tab", async (req, res) => {
  const tab = req.params.tab;
  if (!isReportTab(tab)) {
    fieldError(res, "tab", "Invalid report");
    return;
  }
  const filters = await parseReportQuery(req, res);
  if (!filters) {
    return;
  }
  const summary = await reportSummary(actor(res), activeEntityId(res), filters);
  sendCsv(res, `${tab.replaceAll("_", "-")}-report-${csvStamp()}.csv`, rowsForTab(tab, summary));
});

reportsRouter.get("/", async (req, res) => {
  const filters = await parseReportQuery(req, res);
  if (!filters) {
    return;
  }
  res.json({ reports: await reportSummary(actor(res), activeEntityId(res), filters) });
});
