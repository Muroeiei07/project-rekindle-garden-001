import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, CalendarCheck2, CalendarRange, Flame, TrendingDown, Trophy } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ErrorState, PageLoading } from "@/components/app/states";
import { YearHeatmap } from "@/components/app/year-heatmap";
import { ScoreLegend, ScorePill } from "@/components/app/score";
import { HabitFilter, YearSelect } from "@/components/app/pickers";
import { DayDialog } from "@/components/app/day-dialog";
import { ChartEmpty, ChartTip, axisProps, gridProps } from "@/components/app/chart-kit";
import { useTrackerData } from "@/hooks/use-tracker-data";
import { beYear, parseISO, TH_MONTHS, TH_MONTHS_SHORT, yearRange } from "@/lib/dates";
import { averageScore, byMonth, computeStreaks, dayStatsRange, firstLogDate, habitStat } from "@/lib/scoring";
import { formatPct, HabitIcon } from "@/lib/habit-meta";

const searchSchema = z.object({
  y: z.number().int().min(2000).max(2100).optional(),
  habit: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/yearly")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "สถิติรายปี | MY LIFE TRACKER PRO" },
      { name: "description", content: "Heatmap ทั้งปี คะแนนเฉลี่ยรายเดือน และสรุปกิจวัตรตลอดปีของคุณ" },
      { property: "og:title", content: "สถิติรายปี | MY LIFE TRACKER PRO" },
      { property: "og:description", content: "Heatmap ทั้งปี คะแนนเฉลี่ยรายเดือน และสรุปกิจวัตรตลอดปีของคุณ" },
    ],
  }),
  component: YearlyPage,
});

function YearlyPage() {
  const { data, isLoading, error, refetch } = useTrackerData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/yearly" });
  const [selected, setSelected] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const t = parseISO(data.today);
    const y = search.y ?? t.y;
    const habitId = search.habit && data.habits.some((h) => h.id === search.habit) ? search.habit : null;
    const { from, to } = yearRange(y);
    const end = to < data.today ? to : data.today;
    const days = dayStatsRange(data.ctx, from, to, habitId);
    const past = days.filter((d) => d.date <= end);
    const months = byMonth(past);
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const key = `${y}-${String(i + 1).padStart(2, "0")}`;
      const row = months.find((r) => r.key === key);
      return { label: TH_MONTHS_SHORT[i], month: i, avg: row?.avg ?? null, recorded: row?.recorded ?? 0 };
    });
    const ranked = monthly.filter((r) => r.avg !== null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
    const habits = data.habits
      .map((h) => ({ h, s: habitStat(data.ctx, h.id, from, end < from ? from : end, data.today) }))
      .filter((x) => x.s.loggedDays > 0)
      .sort((a, b) => (b.s.avg ?? 0) - (a.s.avg ?? 0));
    return {
      y, habitId,
      stats: new Map(days.map((d) => [d.date, d])),
      avg: averageScore(past),
      recorded: past.filter((d) => d.score !== null).length,
      perfect: past.filter((d) => d.perfect).length,
      streak: computeStreaks(past, habitId ? 100 : data.threshold, data.today),
      monthly,
      bestMonth: ranked[0] ?? null,
      worstMonth: ranked.length > 1 ? ranked[ranked.length - 1]! : null,
      habits,
      minYear: Math.min(parseISO(firstLogDate(data.logs) ?? data.today).y, t.y),
      maxYear: t.y,
    };
  }, [data, search.y, search.habit]);

  if (isLoading) return <PageLoading />;
  if (error || !data || !view) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div>
      <PageHeader
        title="สถิติรายปี"
        description={`ปี ${beYear(view.y)} · ภาพรวมทุกวันตลอดทั้งปี`}
        actions={
          <>
            <HabitFilter habits={data.habits} value={view.habitId ?? "all"} onChange={(v) => navigate({ search: (p) => ({ ...p, habit: v === "all" ? undefined : v }) })} />
            <YearSelect year={view.y} onChange={(y) => navigate({ search: (p) => ({ ...p, y }) })} minYear={view.minYear} maxYear={view.maxYear} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard emphasis label="เฉลี่ยทั้งปี" value={formatPct(view.avg)} hint="เฉพาะวันที่บันทึก" icon={CalendarRange} />
        <StatCard label="วันที่บันทึก" value={`${view.recorded} วัน`} icon={CalendarCheck2} />
        <StatCard label="วันที่ทำครบทุกข้อ" value={`${view.perfect} วัน`} icon={Trophy} />
        <StatCard label="Streak สูงสุด" value={`${view.streak.longest} วัน`} hint={`ปัจจุบัน ${view.streak.current} วัน`} icon={Flame} />
        <StatCard label="เดือนที่ดีที่สุด" value={<span className="text-lg">{view.bestMonth ? TH_MONTHS[view.bestMonth.month] : "–"}</span>} hint={view.bestMonth ? formatPct(view.bestMonth.avg) : "ยังไม่มีข้อมูล"} icon={Award} />
        <StatCard label="เดือนที่ควรปรับปรุง" value={<span className="text-lg">{view.worstMonth ? TH_MONTHS[view.worstMonth.month] : "–"}</span>} hint={view.worstMonth ? formatPct(view.worstMonth.avg) : "ยังไม่มีข้อมูล"} icon={TrendingDown} />
      </div>

      <Section className="mt-6" title="Heatmap ทั้งปี" description="แตะช่องเพื่อดูหรือแก้ไขวันนั้น" actions={<ScoreLegend className="hidden md:flex" />}>
        <YearHeatmap year={view.y} stats={view.stats} today={data.today} onSelect={(d) => d <= data.today && setSelected(d)} />
        <ScoreLegend className="mt-3 md:hidden" />
      </Section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Section className="lg:col-span-3" title="คะแนนเฉลี่ยรายเดือน" description="เดือนที่ไม่มีการบันทึกจะไม่แสดงแท่ง">
          {view.monthly.every((r) => r.avg === null) ? (
            <ChartEmpty />
          ) : (
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={view.monthly} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="label" {...axisProps} />
                  <YAxis domain={[0, 100]} {...axisProps} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTip labelFormatter={(_, p) => TH_MONTHS[Number(p?.["month"])]} />} />
                  <Bar dataKey="avg" name="คะแนนเฉลี่ย" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section className="lg:col-span-2" title="กิจวัตรตลอดปี" description="เรียงตามคะแนนเฉลี่ย">
          {view.habits.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีข้อมูลในปีนี้</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {view.habits.map(({ h, s }) => (
                <li key={h.id} className="flex items-center gap-3 rounded-xl border px-3 py-2">
                  <HabitIcon icon={h.icon} color={h.color} className="size-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{h.name}</span>
                    <span className="text-xs text-muted-foreground">บันทึก {s.loggedDays} วัน · สำเร็จ {s.successDays} วัน</span>
                  </span>
                  <ScorePill score={s.avg} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <DayDialog data={data} date={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
