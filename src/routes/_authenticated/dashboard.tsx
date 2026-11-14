import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, CalendarCheck2, CalendarDays, CalendarRange, CheckCircle2, Flame, ListChecks, Sparkles, TrendingDown, Trophy } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ErrorState, PageLoading } from "@/components/app/states";
import { DayEditor } from "@/components/app/day-editor";
import { InsightsList, RULES_NOTE } from "@/components/app/insights-panel";
import { ChartEmpty, ChartTip, axisProps, gridProps } from "@/components/app/chart-kit";
import { Button } from "@/components/ui/button";
import { useTrackerData } from "@/hooks/use-tracker-data";
import { addDays, formatThaiDate, monthRange, parseISO, yearRange } from "@/lib/dates";
import { averageScore, computeStreaks, dayStatsRange, firstLogDate, habitStat } from "@/lib/scoring";
import { buildInsights } from "@/lib/insights";
import { formatNumber, formatPct } from "@/lib/habit-meta";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | MY LIFE TRACKER PRO" },
      { name: "description", content: "ภาพรวมคะแนนวันนี้ เดือนนี้ ปีนี้ และ Streak ของคุณ" },
      { property: "og:title", content: "Dashboard | MY LIFE TRACKER PRO" },
      { property: "og:description", content: "ภาพรวมคะแนนวันนี้ เดือนนี้ ปีนี้ และ Streak ของคุณ" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data, isLoading, error, refetch } = useTrackerData();

  const s = useMemo(() => {
    if (!data) return null;
    const { ctx, today, logs, habits, threshold } = data;
    const { y, m } = parseISO(today);
    const first = firstLogDate(logs) ?? today;
    const allDays = dayStatsRange(ctx, first, today);
    const todayStat = allDays[allDays.length - 1]!;
    const mr = monthRange(y, m);
    const yr = yearRange(y);
    const monthDays = allDays.filter((d) => d.date >= mr.from && d.date <= mr.to);
    const yearDays = allDays.filter((d) => d.date >= yr.from && d.date <= yr.to);
    const streak = computeStreaks(allDays, threshold, today);
    const from30 = addDays(today, -29);
    const habitStats = habits
      .filter((h) => !h.archived)
      .map((h) => ({ h, st: habitStat(ctx, h.id, from30, today, today) }))
      .filter((x) => x.st.avg !== null)
      .sort((a, b) => b.st.avg! - a.st.avg!);
    const last30 = dayStatsRange(ctx, from30, today).map((d) => ({ date: d.date, label: String(Number(d.date.slice(8))), score: d.score }));
    return {
      todayStat,
      monthAvg: averageScore(monthDays),
      yearAvg: averageScore(yearDays),
      activeHabits: habits.filter((h) => !h.archived).length,
      recordedDays: allDays.filter((d) => d.score !== null).length,
      perfectDays: allDays.filter((d) => d.perfect).length,
      streak,
      best: habitStats[0] ?? null,
      worst: habitStats.length > 1 ? habitStats[habitStats.length - 1] : null,
      last30,
      insights: buildInsights(ctx, habits, today).slice(0, 4),
    };
  }, [data]);

  if (isLoading) return <PageLoading />;
  if (error || !data || !s) return <ErrorState error={error} onRetry={refetch} />;

  const name = data.profile.display_name?.split(" ")[0];
  return (
    <div>
      <PageHeader
        title={name ? `สวัสดี ${name}` : "ภาพรวมชีวิต"}
        description={formatThaiDate(data.today, { weekday: true })}
        actions={<Button asChild><Link to="/tracker"><CalendarCheck2 /> บันทึกวันนี้</Link></Button>}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard emphasis label="คะแนนวันนี้" value={formatPct(s.todayStat.score)} hint={s.todayStat.score === null ? "ยังไม่ได้บันทึกวันนี้" : "แตะเพื่อแก้ไข"} icon={Sparkles} to="/tracker" />
        <StatCard label="เฉลี่ยเดือนนี้" value={formatPct(s.monthAvg)} hint="ดูรายงานรายเดือน" icon={CalendarDays} to="/report" />
        <StatCard label="เฉลี่ยปีนี้" value={formatPct(s.yearAvg)} hint="ดูสถิติรายปี" icon={CalendarRange} to="/yearly" />
        <StatCard label="กิจวัตรทั้งหมด" value={s.activeHabits} hint="จัดการกิจวัตร" icon={ListChecks} to="/habits" />
        <StatCard label="สำเร็จวันนี้" value={`${s.todayStat.completed}/${s.todayStat.scheduled}`} hint="กิจวัตรที่ถึงเป้า" icon={CheckCircle2} to="/tracker" />
        <StatCard label="วันที่บันทึกข้อมูล" value={`${formatNumber(s.recordedDays, 0)} วัน`} hint="ดูปฏิทิน" icon={CalendarDays} to="/calendar" />
        <StatCard label="วันที่ทำครบทุกข้อ" value={`${formatNumber(s.perfectDays, 0)} วัน`} hint="ดูปฏิทิน" icon={Trophy} to="/calendar" />
        <StatCard label="Streak สูงสุด" value={`${s.streak.longest} วัน`} hint={`ปัจจุบัน ${s.streak.current} วัน · เกณฑ์ ≥${data.threshold}%`} icon={Flame} to="/statistics" />
        <StatCard label="ทำได้ดีที่สุด" value={<span className="line-clamp-1 text-lg">{s.best?.h.name ?? "–"}</span>} hint={s.best ? `เฉลี่ย ${formatPct(s.best.st.avg)} (30 วัน)` : "ยังไม่มีข้อมูล"} icon={Award} to="/statistics" search={s.best ? { habit: s.best.h.id } : undefined} />
        <StatCard label="ควรปรับปรุง" value={<span className="line-clamp-1 text-lg">{s.worst?.h.name ?? "–"}</span>} hint={s.worst ? `เฉลี่ย ${formatPct(s.worst.st.avg)} (30 วัน)` : "ยังไม่มีข้อมูล"} icon={TrendingDown} to="/statistics" search={s.worst ? { habit: s.worst.h.id } : undefined} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Section className="lg:col-span-3" title="คะแนนรายวัน 30 วันล่าสุด" description="จุดที่ขาดหายคือวันที่ไม่ได้บันทึก (ไม่นับเป็น 0)" actions={<Button asChild variant="ghost" size="sm"><Link to="/statistics">ดูสถิติทั้งหมด</Link></Button>}>
          {s.last30.every((d) => d.score === null) ? (
            <ChartEmpty text="เริ่มบันทึกกิจวัตรเพื่อดูกราฟ" />
          ) : (
            <div className="h-60">
              <ResponsiveContainer>
                <AreaChart data={s.last30} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="dashFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="label" {...axisProps} interval={2} />
                  <YAxis domain={[0, 100]} {...axisProps} />
                  <Tooltip content={<ChartTip labelFormatter={(_, p) => formatThaiDate(String(p?.['date']))} />} />
                  <Area type="monotone" dataKey="score" name="คะแนน" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#dashFill)" connectNulls={false} dot={{ r: 2.5, fill: "var(--chart-1)" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section className="lg:col-span-2" title="บทวิเคราะห์" description={RULES_NOTE}>
          <InsightsList insights={s.insights} />
        </Section>
      </div>

      <div className="mt-6">
        <Section title="บันทึกด่วนวันนี้" description="แตะเพื่อบันทึก ตัวเลขจะอัปเดตทุกการ์ดด้านบนทันที">
          <DayEditor data={data} date={data.today} compact />
        </Section>
      </div>
    </div>
  );
}
