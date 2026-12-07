import { isValidTimeZone, processTimezone } from "./reminderBuckets.js";

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isYmd(value: string): boolean {
  if (!YMD.test(value)) {
    return false;
  }
  const [, year, month, day] = YMD.exec(value) ?? [];
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
}

function wallParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function tzOffsetMs(instant: Date, timeZone: string): number {
  const wall = wallParts(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - instant.getTime();
}

function zonedWallToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = new Date(utcGuess - tzOffsetMs(new Date(utcGuess), timeZone));
  return new Date(utcGuess - tzOffsetMs(first, timeZone));
}

export function startOfZonedDay(ymd: string, timeZone: string): Date {
  const match = YMD.exec(ymd);
  if (!match) {
    throw new Error("Invalid date");
  }
  return zonedWallToUtc(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0, 0, timeZone);
}

export function endOfZonedDay(ymd: string, timeZone: string): Date {
  const match = YMD.exec(ymd);
  if (!match) {
    throw new Error("Invalid date");
  }
  return zonedWallToUtc(Number(match[1]), Number(match[2]), Number(match[3]), 23, 59, 59, timeZone);
}

/** Calendar date an instant falls on in the given zone, not in UTC. */
export function zonedYmd(instant: Date, timeZone: string) {
  const wall = wallParts(instant, timeZone);
  return { year: wall.year, month: wall.month, day: wall.day };
}

export function zonedDateKey(instant: Date, timeZone: string): string {
  const wall = zonedYmd(instant, timeZone);
  return `${wall.year}-${String(wall.month).padStart(2, "0")}-${String(wall.day).padStart(2, "0")}`;
}

export function yearMonthKey(instant: Date, timeZone: string): string {
  const wall = wallParts(instant, timeZone);
  return `${wall.year}-${String(wall.month).padStart(2, "0")}`;
}

export function zonedMonthBounds(year: number, month: number, timeZone: string) {
  const start = zonedWallToUtc(year, month, 1, 0, 0, 0, timeZone);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = zonedWallToUtc(year, month, lastDay, 23, 59, 59, timeZone);
  return { start, end };
}

export function currentAndPreviousZonedMonthRanges(now: Date, timeZone: string) {
  const wall = wallParts(now, timeZone);
  const current = zonedMonthBounds(wall.year, wall.month, timeZone);
  const prevMonth = wall.month === 1 ? 12 : wall.month - 1;
  const prevYear = wall.month === 1 ? wall.year - 1 : wall.year;
  const previous = zonedMonthBounds(prevYear, prevMonth, timeZone);
  return { current, previous };
}

export function resolveTimezone(raw: string | undefined): string | null {
  const timezone = raw?.trim() || processTimezone();
  return isValidTimeZone(timezone) ? timezone : null;
}
