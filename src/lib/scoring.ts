import { addDays, eachDay, monthKey, weekday, weekStart, type ISODate } from "./dates";

export type TrackingType = "checkbox" | "percentage" | "number" | "duration" | "count";
export type Direction = "at_least" | "at_most";

export interface HabitLite {
  id: string;
  category_id: string;
  name: string;
  tracking_type: TrackingType;
  target: number;
  direction: Direction;
  weight: number;
  days_of_week: number[];
  archived: boolean;
  start_date: ISODate;
}

export interface CategoryLite {
  id: string;
  name: string;
  weight: number;
}

export interface LogLite {
  habit_id: string;
  log_date: ISODate;
  value: number;
  score: number;
}

/** Mirrors the database trigger so the UI can preview a score before saving. */
export function computeScore(
  habit: Pick<HabitLite, "tracking_type" | "target" | "direction">,
  value: number,
): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (habit.tracking_type === "checkbox") return value >= 1 ? 100 : 0;
  const target = Number(habit.target);
  if (!(target > 0)) return 0;
  let s: number;
  if (habit.direction === "at_most") {
    s = value <= target ? 100 : Math.max(0, (target / value) * 100);
  } else {
    s = Math.min(100, Math.max(0, (value / target) * 100));
  }
  return Math.round(s * 100) / 100;
}

export function isScheduled(habit: HabitLite, date: ISODate): boolean {
  return !habit.archived && date >= habit.start_date && habit.days_of_week.includes(weekday(date));
}

export function groupLogsByDate(logs: LogLite[]): Map<ISODate, LogLite[]> {
  const map = new Map<ISODate, LogLite[]>();
  for (const l of logs) {
    const arr = map.get(l.log_date);
    if (arr) arr.push(l);
    else map.set(l.log_date, [l]);
  }
  return map;
}

/**
 * Weighted daily score. Only habits that have a log that day are counted.
 * Habit scores are averaged inside their category by habit weight, then categories are
 * combined by category weight. Returns null when nothing was logged (no data ≠ failure).
 */
export function dailyScore(
  dayLogs: LogLite[] | undefined,
  habitsById: Map<string, HabitLite>,
  categoriesById: Map<string, CategoryLite>,
): number | null {
  if (!dayLogs || dayLogs.length === 0) return null;
  const perCat = new Map<string, { sum: number; w: number }>();
  for (const log of dayLogs) {
    const h = habitsById.get(log.habit_id);
    if (!h) continue;
    const w = Number(h.weight) > 0 ? Number(h.weight) : 1;
    const acc = perCat.get(h.category_id) ?? { sum: 0, w: 0 };
    acc.sum += Number(log.score) * w;
    acc.w += w;
    perCat.set(h.category_id, acc);
  }
  if (perCat.size === 0) return null;
  let total = 0;
  let totalW = 0;
  let plain = 0;
  for (const [catId, acc] of perCat) {
    const catScore = acc.sum / acc.w;
    const cw = Number(categoriesById.get(catId)?.weight ?? 0);
    total += catScore * cw;
    totalW += cw;
    plain += catScore;
  }
  const score = totalW > 0 ? total / totalW : plain / perCat.size;
  return Math.round(score * 10) / 10;
}

export interface DayStat {
  date: ISODate;
  /** null = no record that day */
  score: number | null;
  logged: number;
  scheduled: number;
  completed: number;
  perfect: boolean;
}

export interface ScoringContext {
  habits: HabitLite[];
  habitsById: Map<string, HabitLite>;
  categoriesById: Map<string, CategoryLite>;
  logsByDate: Map<ISODate, LogLite[]>;
}

export function makeContext(habits: HabitLite[], categories: CategoryLite[], logs: LogLite[]): ScoringContext {
  return {
    habits,
    habitsById: new Map(habits.map((h) => [h.id, h])),
    categoriesById: new Map(categories.map((c) => [c.id, c])),
    logsByDate: groupLogsByDate(logs),
  };
}

export function dayStat(ctx: ScoringContext, date: ISODate, habitId?: string | null): DayStat {
  const all = ctx.logsByDate.get(date) ?? [];
  if (habitId) {
    const h = ctx.habitsById.get(habitId);
    const log = all.find((l) => l.habit_id === habitId);
    const scheduled = h && isScheduled(h, date) ? 1 : 0;
    const score = log ? Number(log.score) : null;
    return {
      date,
      score,
      logged: log ? 1 : 0,
      scheduled,
      completed: log && Number(log.score) >= 100 ? 1 : 0,
      perfect: !!log && Number(log.score) >= 100,
    };
  }
  const dayLogs = all.filter((l) => ctx.habitsById.has(l.habit_id));
  const scheduledHabits = ctx.habits.filter((h) => isScheduled(h, date));
  const byHabit = new Map(dayLogs.map((l) => [l.habit_id, l]));
  const completed = dayLogs.filter((l) => Number(l.score) >= 100).length;
  const perfect =
    scheduledHabits.length > 0 &&
    scheduledHabits.every((h) => Number(byHabit.get(h.id)?.score ?? -1) >= 100);
  return {
    date,
    score: dailyScore(dayLogs, ctx.habitsById, ctx.categoriesById),
    logged: dayLogs.length,
    scheduled: scheduledHabits.length,
    completed,
    perfect,
  };
}

export function dayStatsRange(ctx: ScoringContext, from: ISODate, to: ISODate, habitId?: string | null): DayStat[] {
  return eachDay(from, to).map((d) => dayStat(ctx, d, habitId));
}

export function average(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

/** Average of recorded days only — days with no record are excluded. */
export function averageScore(days: DayStat[]): number | null {
  return average(days.map((d) => d.score));
}

export interface StreakResult {
  current: number;
  longest: number;
}

/**
 * Streak rule: a recorded day whose score ≥ threshold extends the streak; a recorded day
 * below threshold breaks it; a day with no record is skipped (it neither extends nor breaks).
 * Days after `today` are ignored.
 */
export function computeStreaks(
  days: { date: ISODate; score: number | null }[],
  threshold: number,
  today: ISODate,
): StreakResult {
  const sorted = [...days].filter((d) => d.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  let longest = 0;
  let run = 0;
  for (const d of sorted) {
    if (d.score === null) continue;
    if (d.score >= threshold) {
      run += 1;
      longest = Math.max(longest, run);
    } else run = 0;
  }
  let current = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const d = sorted[i]!;
    if (d.score === null) continue;
    if (d.score >= threshold) current += 1;
    else break;
  }
  return { current, longest };
}

export interface HabitStat {
  habitId: string;
  avg: number | null;
  loggedDays: number;
  successDays: number;
  missedDays: number;
  scheduledDays: number;
  unrecordedDays: number;
  /** success ÷ recorded days, in % */
  consistency: number | null;
  currentStreak: number;
  longestStreak: number;
}

export function habitStat(ctx: ScoringContext, habitId: string, from: ISODate, to: ISODate, today: ISODate): HabitStat {
  const h = ctx.habitsById.get(habitId);
  const end = to < today ? to : today;
  let logged = 0;
  let success = 0;
  let scheduled = 0;
  let unrecorded = 0;
  const scores: number[] = [];
  const series: { date: ISODate; score: number | null }[] = [];
  for (const d of eachDay(from, end)) {
    const log = ctx.logsByDate.get(d)?.find((l) => l.habit_id === habitId);
    const sched = h ? isScheduled(h, d) : false;
    if (sched) scheduled += 1;
    if (log) {
      logged += 1;
      scores.push(Number(log.score));
      if (Number(log.score) >= 100) success += 1;
      series.push({ date: d, score: Number(log.score) });
    } else if (sched) {
      unrecorded += 1;
    }
  }
  const streak = computeStreaks(series, 100, today);
  return {
    habitId,
    avg: average(scores),
    loggedDays: logged,
    successDays: success,
    missedDays: logged - success,
    scheduledDays: scheduled,
    unrecordedDays: unrecorded,
    consistency: logged > 0 ? Math.round((success / logged) * 1000) / 10 : null,
    currentStreak: streak.current,
    longestStreak: streak.longest,
  };
}

export function categoryScores(ctx: ScoringContext, from: ISODate, to: ISODate): { categoryId: string; avg: number | null }[] {
  const acc = new Map<string, number[]>();
  for (const d of eachDay(from, to)) {
    for (const l of ctx.logsByDate.get(d) ?? []) {
      const h = ctx.habitsById.get(l.habit_id);
      if (!h) continue;
      const arr = acc.get(h.category_id) ?? [];
      arr.push(Number(l.score));
      acc.set(h.category_id, arr);
    }
  }
  return [...ctx.categoriesById.keys()].map((id) => ({ categoryId: id, avg: average(acc.get(id) ?? []) }));
}

export function groupAverage(days: DayStat[], keyFn: (d: ISODate) => string): { key: string; avg: number | null; recorded: number }[] {
  const map = new Map<string, number[]>();
  const order: string[] = [];
  for (const d of days) {
    const k = keyFn(d.date);
    if (!map.has(k)) {
      map.set(k, []);
      order.push(k);
    }
    if (d.score !== null) map.get(k)!.push(d.score);
  }
  return order.map((k) => ({ key: k, avg: average(map.get(k)!), recorded: map.get(k)!.length }));
}

export const byMonth = (days: DayStat[]) => groupAverage(days, monthKey);
export const byWeek = (days: DayStat[], startsOn: 0 | 1 = 1) => groupAverage(days, (d) => weekStart(d, startsOn));

/** Least-squares slope of score per recorded day index (points per day). */
export function trendSlope(days: DayStat[]): number | null {
  const pts = days
    .map((d, i) => ({ x: i, y: d.score }))
    .filter((p): p is { x: number; y: number } => p.y !== null);
  if (pts.length < 3) return null;
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n;
  const my = pts.reduce((a, p) => a + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

/** Trailing moving average over recorded days within the window. */
export function movingAverage(days: DayStat[], window = 7): (number | null)[] {
  return days.map((_, i) => average(days.slice(Math.max(0, i - window + 1), i + 1).map((d) => d.score)));
}

export type ScoreLevel = "excellent" | "good" | "mid" | "low" | "none";

/** Calendar colour bands: 90–100, 70–89, 40–69, 1–39, no data. A recorded 0 is shown as low. */
export function scoreLevel(score: number | null | undefined): ScoreLevel {
  if (score === null || score === undefined) return "none";
  if (score >= 90) return "excellent";
  if (score >= 70) return "good";
  if (score >= 40) return "mid";
  return "low";
}

export function firstLogDate(logs: LogLite[]): ISODate | null {
  let min: ISODate | null = null;
  for (const l of logs) if (!min || l.log_date < min) min = l.log_date;
  return min;
}

export function lastNDays(today: ISODate, n: number): { from: ISODate; to: ISODate } {
  return { from: addDays(today, -(n - 1)), to: today };
}
