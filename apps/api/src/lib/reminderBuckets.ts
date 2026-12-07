import type { ReminderCounts, ReminderFilter } from "@testron/shared";

export type ReminderBucket = "overdue" | "due_today" | "upcoming";

export function processTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Server cron default — prefers `TZ` when valid (e.g. `Asia/Kolkata` on GCP). */
export function appTimezone(): string {
  const fromEnv = process.env.TZ?.trim();
  if (fromEnv && isValidTimeZone(fromEnv)) {
    return fromEnv;
  }
  return processTimezone();
}

export function isValidTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function dateKey(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function classifyFollowUp(instant: Date, now: Date, timeZone: string): ReminderBucket {
  if (instant.getTime() < now.getTime()) {
    return "overdue";
  }
  if (dateKey(instant, timeZone) === dateKey(now, timeZone)) {
    return "due_today";
  }
  return "upcoming";
}

export function matchesReminderFilter(bucket: ReminderBucket, filter: ReminderFilter): boolean {
  if (filter === "all") {
    return bucket === "overdue" || bucket === "due_today";
  }
  return bucket === filter;
}

export function isDueOrOverdueAt(instant: Date, now: Date, timeZone: string): boolean {
  const bucket = classifyFollowUp(instant, now, timeZone);
  return bucket === "overdue" || bucket === "due_today";
}

/** Count follow-up buckets across all matching leads (not capped by list pagination). */
export function countFollowUpBuckets(
  rows: Array<{ nextFollowUpAt: Date | null }>,
  now: Date,
  timeZone: string,
): ReminderCounts {
  const counts: ReminderCounts = { overdue: 0, dueToday: 0, upcoming: 0, expiringQuotes: 0, expiredQuotes: 0 };
  for (const row of rows) {
    if (!row.nextFollowUpAt) {
      continue;
    }
    const bucket = classifyFollowUp(row.nextFollowUpAt, now, timeZone);
    if (bucket === "overdue") {
      counts.overdue += 1;
    } else if (bucket === "due_today") {
      counts.dueToday += 1;
    } else {
      counts.upcoming += 1;
    }
  }
  return counts;
}
