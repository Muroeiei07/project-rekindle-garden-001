import { getLanguage } from "@/i18n";
/**
 * Date helpers that work on plain "YYYY-MM-DD" strings so that calendar days never
 * shift because of the device time zone. "Today" is resolved in the user's chosen zone.
 */

export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(y: number, m: number, d: number): ISODate {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parseISO(iso: ISODate): { y: number; m: number; d: number } {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  return { y, m, d };
}

/** UTC-based Date for arithmetic; never displayed with local offsets. */
function utc(iso: ISODate): Date {
  const { y, m, d } = parseISO(iso);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): ISODate {
  return toISO(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function todayInTz(timeZone = "Asia/Bangkok", now: Date = new Date()): ISODate {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return fromUTC(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
  }
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((utc(a).getTime() - utc(b).getTime()) / 86400000);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(iso: ISODate): number {
  return utc(iso).getUTCDay();
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 30;
}

export function monthRange(y: number, m: number): { from: ISODate; to: ISODate } {
  return { from: toISO(y, m, 1), to: toISO(y, m, daysInMonth(y, m)) };
}

export function yearRange(y: number): { from: ISODate; to: ISODate } {
  return { from: toISO(y, 1, 1), to: toISO(y, 12, 31) };
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (from > to) return out;
  let cur = from;
  while (cur <= to) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function weekStart(iso: ISODate, startsOn: 0 | 1 = 1): ISODate {
  const wd = weekday(iso);
  const back = (wd - startsOn + 7) % 7;
  return addDays(iso, -back);
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function prevMonth(y: number, m: number): { y: number; m: number } {
  return m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
}

export function nextMonth(y: number, m: number): { y: number; m: number } {
  return m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
}

export const TH_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
export const TH_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
export const TH_WEEKDAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
export const TH_WEEKDAYS_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

/** Buddhist-era year as commonly shown in Thai UIs. */
export function beYear(y: number): number {
  return getLanguage() === "th" ? y + 543 : y;
}

export function formatThaiDate(iso: ISODate, opts: { weekday?: boolean; short?: boolean } = {}): string {
  if (getLanguage() !== "th") return new Intl.DateTimeFormat(getLanguage(), { timeZone: "UTC", year: "numeric", month: opts.short ? "short" : "long", day: "numeric", ...(opts.weekday ? { weekday: "long" as const } : {}) }).format(utc(iso));
  const { y, m, d } = parseISO(iso);
  const month = opts.short ? TH_MONTHS_SHORT[m - 1] : TH_MONTHS[m - 1];
  const base = `${d} ${month} ${beYear(y)}`;
  return opts.weekday ? `วัน${TH_WEEKDAYS[weekday(iso)]}ที่ ${base}` : base;
}

export function formatMonthYear(y: number, m: number, short = false): string {
  if (getLanguage() !== "th") return new Intl.DateTimeFormat(getLanguage(), { timeZone: "UTC", month: short ? "short" : "long", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return `${short ? TH_MONTHS_SHORT[m - 1] : TH_MONTHS[m - 1]} ${beYear(y)}`;
}

/** Localized labels are derived at render time, not captured at module evaluation. */
export function monthNames(short = false): string[] {
  if (getLanguage() === "th") return short ? TH_MONTHS_SHORT : TH_MONTHS;
  const format = new Intl.DateTimeFormat(getLanguage(), { timeZone: "UTC", month: short ? "short" : "long" });
  return Array.from({ length: 12 }, (_, month) => format.format(new Date(Date.UTC(2024, month, 1))));
}
export function weekdayNames(short = false): string[] {
  if (getLanguage() === "th") return short ? TH_WEEKDAYS_SHORT : TH_WEEKDAYS;
  const format = new Intl.DateTimeFormat(getLanguage(), { timeZone: "UTC", weekday: short ? "short" : "long" });
  return Array.from({ length: 7 }, (_, day) => format.format(new Date(Date.UTC(2024, 0, 7 + day))));
}
