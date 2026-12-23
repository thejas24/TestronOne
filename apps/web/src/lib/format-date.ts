/**
 * SPEC-0011-ADD-001 R7: day month year dates, the same for every user and office
 * ("31 Jan 2026"; with time "31 Jan 2026, 10:36"), instead of the browser's US-style default.
 */
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const DATE_TIME = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const formatDate = (value: string | Date) => DATE.format(new Date(value));
export const formatDateTime = (value: string | Date) => DATE_TIME.format(new Date(value));
/** "Wednesday, 23 December 2026" (some browsers omit the comma after the weekday; it is always added). */
export const formatLongDate = (value: Date) => LONG.format(value).replace(/^(\w+),? /, "$1, ");
