/**
 * The gym's timezone, from GET /api/config. Dates the server sends are instants; "today", the current month and
 * clock times are the gym's, not the browser's. Before this a laptop in another zone (or a staff member
 * travelling) saw a different "today" from the server and the CSV exports.
 *
 * Undefined until loaded, which means the browser's zone; in a browser at the gym the two are the same.
 */
let timeZone: string | undefined;

export function setGymTimeZone(zone: string | undefined) {
  timeZone = zone;
}

export const gymTimeZone = () => timeZone;

const pad = (n: number) => String(n).padStart(2, "0");

export type GymDateParts = {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
  /** Monday-first: 0 = Monday … 6 = Sunday. */
  weekday: number;
  hour: number;
  minute: number;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The gym's wall-clock reading of an instant. */
export function gymParts(at: Date = new Date()): GymDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";

  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

/** "2026-09-03": the gym's calendar date for an instant. */
export function gymDayKey(at: Date = new Date()): string {
  const { year, month, day } = gymParts(at);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** "2026-09": the gym's month for an instant, `monthsBack` months earlier. */
export function gymMonthKey(at: Date = new Date(), monthsBack = 0): string {
  const { year, month } = gymParts(at);
  const index = year * 12 + (month - 1) - monthsBack;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** "07:05 AM" in the gym's zone. */
export function formatGymTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hour12: true });
}

/** "Saturday" in the gym's zone. */
export function gymWeekdayName(at: Date = new Date()): string {
  return at.toLocaleDateString("en-US", { timeZone, weekday: "long" });
}
