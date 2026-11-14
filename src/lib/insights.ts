import { addDays, eachDay, parseISO, TH_WEEKDAYS, weekday, type ISODate } from "./dates";
import { average, habitStat, type HabitLite, type ScoringContext, dayStatsRange } from "./scoring";

export type InsightTone = "positive" | "negative" | "neutral";
export interface Insight {
  tone: InsightTone;
  title: string;
  detail: string;
}

export interface GoalSuggestion {
  habitId: string;
  habitName: string;
  currentTarget: number;
  suggestedTarget: number;
  unit: string | null;
  reason: string;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("th-TH");

/**
 * Rule-based analysis (not AI): compares recorded averages across windows and
 * only reports a pattern when there are enough recorded days to support it.
 */
export function buildInsights(
  ctx: ScoringContext,
  habits: (HabitLite & { unit?: string | null })[],
  today: ISODate,
  windowDays = 30,
): Insight[] {
  const out: Insight[] = [];
  const from = addDays(today, -(windowDays - 1));
  const active = habits.filter((h) => !h.archived);

  const stats = active
    .map((h) => ({ h, s: habitStat(ctx, h.id, from, today, today) }))
    .filter((x) => x.s.loggedDays >= 3 && x.s.avg !== null);

  if (stats.length === 0) {
    return [
      {
        tone: "neutral",
        title: "ข้อมูลยังไม่พอสำหรับการวิเคราะห์",
        detail: `บันทึกกิจวัตรอย่างน้อย 3 วันในช่วง ${windowDays} วันล่าสุด ระบบจึงจะเริ่มสรุปแนวโน้มให้`,
      },
    ];
  }

  const sorted = [...stats].sort((a, b) => b.s.avg! - a.s.avg!);
  const best = sorted[0]!;
  out.push({
    tone: "positive",
    title: `จุดแข็ง: ${best.h.name}`,
    detail: `คะแนนเฉลี่ย ${fmt(best.s.avg!)}% จาก ${best.s.loggedDays} วันที่บันทึก ทำได้ตามเป้า ${best.s.successDays} วัน`,
  });
  if (sorted.length > 1) {
    const worst = sorted[sorted.length - 1]!;
    if (worst.s.avg! < best.s.avg!) {
      out.push({
        tone: "negative",
        title: `ควรปรับปรุง: ${worst.h.name}`,
        detail: `คะแนนเฉลี่ย ${fmt(worst.s.avg!)}% จาก ${worst.s.loggedDays} วันที่บันทึก ลองแบ่งเป้าหมายให้เล็กลงหรือย้ายไปช่วงเวลาที่สะดวกกว่า`,
      });
    }
  }

  // Trend: last 14 days vs the 14 before
  const recentFrom = addDays(today, -13);
  const prevFrom = addDays(today, -27);
  const prevTo = addDays(today, -14);
  for (const h of active) {
    const r = habitStat(ctx, h.id, recentFrom, today, today);
    const p = habitStat(ctx, h.id, prevFrom, prevTo, today);
    if (r.loggedDays < 3 || p.loggedDays < 3 || r.avg === null || p.avg === null) continue;
    const diff = r.avg - p.avg;
    if (diff >= 10) {
      out.push({
        tone: "positive",
        title: `${h.name} ดีขึ้น`,
        detail: `คุณทำกิจวัตร${h.name}ได้สม่ำเสมอขึ้นในช่วง 2 สัปดาห์ที่ผ่านมา (${fmt(p.avg)}% → ${fmt(r.avg)}%)`,
      });
    } else if (diff <= -10) {
      out.push({
        tone: "negative",
        title: `${h.name} เริ่มลดลง`,
        detail: `คะแนนเฉลี่ย 2 สัปดาห์ล่าสุดลดลงจาก ${fmt(p.avg)}% เป็น ${fmt(r.avg)}% ลองทบทวนว่ามีอะไรเปลี่ยนไปในตารางชีวิต`,
      });
    }
  }

  // Early vs late month (uses last ~90 days)
  const longFrom = addDays(today, -89);
  for (const h of active) {
    const early: number[] = [];
    const late: number[] = [];
    for (const d of eachDay(longFrom, today)) {
      const l = ctx.logsByDate.get(d)?.find((x) => x.habit_id === h.id);
      if (!l) continue;
      (parseISO(d).d <= 15 ? early : late).push(Number(l.score));
    }
    if (early.length >= 5 && late.length >= 5) {
      const e = average(early)!;
      const lt = average(late)!;
      if (e - lt >= 15) {
        out.push({
          tone: "negative",
          title: `${h.name} ลดลงช่วงปลายเดือน`,
          detail: `คุณมีแนวโน้มทำกิจวัตร${h.name}ได้น้อยลงในช่วงปลายเดือน (${fmt(e)}% → ${fmt(lt)}%) ลองลดเป้าหมายให้เหมาะสมกับตารางชีวิต`,
        });
      }
    }
  }

  // Weekday performance
  const days = dayStatsRange(ctx, addDays(today, -55), today);
  const byWd = new Map<number, number[]>();
  for (const d of days) {
    if (d.score === null) continue;
    const wd = weekday(d.date);
    byWd.set(wd, [...(byWd.get(wd) ?? []), d.score]);
  }
  const wdAvgs = [...byWd.entries()]
    .filter(([, v]) => v.length >= 2)
    .map(([wd, v]) => ({ wd, avg: average(v)! }));
  if (wdAvgs.length >= 3) {
    wdAvgs.sort((a, b) => b.avg - a.avg);
    const hi = wdAvgs[0]!;
    const lo = wdAvgs[wdAvgs.length - 1]!;
    if (hi.avg - lo.avg >= 8) {
      out.push({
        tone: "neutral",
        title: "วันที่มีประสิทธิภาพสูงและต่ำ",
        detail: `วัน${TH_WEEKDAYS[hi.wd]}คือวันที่ทำได้ดีที่สุด (${fmt(hi.avg)}%) ส่วนวัน${TH_WEEKDAYS[lo.wd]}ทำได้น้อยที่สุด (${fmt(lo.avg)}%)`,
      });
    }
  }

  // Long-term consistency
  const recorded = days.filter((d) => d.score !== null).length;
  if (days.length > 0) {
    const pct = Math.round((recorded / days.length) * 100);
    out.push({
      tone: pct >= 70 ? "positive" : pct >= 40 ? "neutral" : "negative",
      title: "ความสม่ำเสมอในการบันทึก",
      detail: `ใน 8 สัปดาห์ล่าสุด คุณบันทึกข้อมูล ${recorded} จาก ${days.length} วัน (${pct}%)`,
    });
  }

  return out;
}

export function suggestGoals(
  ctx: ScoringContext,
  habits: (HabitLite & { unit?: string | null })[],
  from: ISODate,
  to: ISODate,
  today: ISODate,
): GoalSuggestion[] {
  const out: GoalSuggestion[] = [];
  for (const h of habits.filter((x) => !x.archived && x.tracking_type !== "checkbox")) {
    const s = habitStat(ctx, h.id, from, to, today);
    if (s.loggedDays < 5 || s.avg === null) continue;
    const t = Number(h.target);
    const round = (n: number) => (t >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
    if (h.direction === "at_least") {
      if (s.avg >= 90) {
        out.push({ habitId: h.id, habitName: h.name, currentTarget: t, suggestedTarget: round(t * 1.15), unit: h.unit ?? null, reason: `ทำได้เฉลี่ย ${fmt(s.avg)}% ลองเพิ่มความท้าทายอีกเล็กน้อย` });
      } else if (s.avg < 50) {
        out.push({ habitId: h.id, habitName: h.name, currentTarget: t, suggestedTarget: round(Math.max(t * 0.6, (t * s.avg) / 100 + t * 0.1)), unit: h.unit ?? null, reason: `ทำได้เฉลี่ย ${fmt(s.avg)}% ลดเป้าให้ทำได้จริงก่อน แล้วค่อยเพิ่ม` });
      }
    } else if (s.avg >= 95) {
      out.push({ habitId: h.id, habitName: h.name, currentTarget: t, suggestedTarget: round(t * 0.85), unit: h.unit ?? null, reason: `คุมได้ดีมาก ลองตั้งเพดานให้ต่ำลงอีก` });
    }
  }
  return out;
}
