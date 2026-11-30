import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { addDays, monthRange, parseISO, prevMonth, weekStart, yearRange, type ISODate } from "./dates";

export type GoalPeriod = "daily" | "weekly" | "monthly" | "yearly";

export interface PeriodRange {
  from: ISODate;
  to: ISODate;
}

/** The period that contains `today`. */
export function currentPeriod(period: GoalPeriod, today: ISODate, weekStartsOn: 0 | 1 = 1): PeriodRange {
  const { y, m } = parseISO(today);
  if (period === "daily") return { from: today, to: today };
  if (period === "weekly") {
    const from = weekStart(today, weekStartsOn);
    return { from, to: addDays(from, 6) };
  }
  if (period === "monthly") return monthRange(y, m);
  return yearRange(y);
}

/** The most recent fully finished period before the current one. */
export function previousPeriod(period: GoalPeriod, today: ISODate, weekStartsOn: 0 | 1 = 1): PeriodRange {
  const { y, m } = parseISO(today);
  if (period === "daily") {
    const d = addDays(today, -1);
    return { from: d, to: d };
  }
  if (period === "weekly") {
    const from = addDays(weekStart(today, weekStartsOn), -7);
    return { from, to: addDays(from, 6) };
  }
  if (period === "monthly") {
    const p = prevMonth(y, m);
    return monthRange(p.y, p.m);
  }
  return yearRange(y - 1);
}

/** A goal is met when the period's average score (recorded days only) reaches the target. */
export function isGoalMet(score: number | null, targetPercent: number): boolean {
  return score !== null && score >= targetPercent;
}

export const PERIOD_LABELS: Record<GoalPeriod, string> = {
  daily: "รายวัน",
  weekly: "รายสัปดาห์",
  monthly: "รายเดือน",
  yearly: "รายปี",
};
