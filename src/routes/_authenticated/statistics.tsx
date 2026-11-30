import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { z } from "zod";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Activity, ArrowDownRight, ArrowUpRight, CalendarCheck2, Flame, Percent } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ErrorState, PageLoading } from "@/components/app/states";
import { HabitFilter } from "@/components/app/pickers";
import { ScorePill } from "@/components/app/score";
import { InsightsList, RULES_NOTE } from "@/components/app/insights-panel";
import { ChartEmpty, ChartTip, axisProps, gridProps } from "@/components/app/chart-kit";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTrackerData } from "@/hooks/use-tracker-data";
import { addDays, formatThaiDate, monthRange, parseISO, prevMonth, weekStart } from "@/lib/dates";
import {
  averageScore, byWeek, categoryScores, computeStreaks, dayStatsRange, firstLogDate, habitStat, movingAverage, trendSlope,
} from "@/lib/scoring";
import { buildInsights } from "@/lib/insights";
import { formatNumber, formatPct, HabitIcon } from "@/lib/habit-meta";
import { cn } from "@/lib/utils";

const RANGES = { "30": "30 วันล่าสุด", "90": "90 วันล่าสุด", "365": "1 ปีล่าสุด", all: "ทั้งหมด" } as const;
type RangeKey = keyof typeof RANGES;

const searchSchema = z.object({
  habit: z.string().optional(),
  range: z.enum(["30", "90", "365", "all"]).optional(),
});

export const Route = createFileRoute("/_authenticated/statistics")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("สถิติและกราฟ | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("กราฟแนวโน้ม เปรียบเทียบรายสัปดาห์และรายเดือน และสถิติของแต่ละกิจวัตร") },
      { property: "og:title", content: tr("สถิติและกราฟ | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("กราฟแนวโน้ม เปรียบเทียบรายสัปดาห์และรายเดือน และสถิติของแต่ละกิจวัตร") },
    ],
  }),
  component: StatisticsPage,
});

function Delta({ now, prev }: { now: number | null; prev: number | null }) {
  useLanguage();
  if (now === null || prev === null) return <span className="text-muted-foreground">{tr("ไม่มีข้อมูลเทียบ", [])}</span>;
  const d = Math.round((now - prev) * 10) / 10;
  const up = d >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-success" : "text-destructive")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {tr("{0}{1} คะแนน", [up ? "+" : "", formatNumber(d)])}</span>
  );
}

const PIE_COLORS = ["var(--chart-1)", "var(--destructive)", "var(--muted)"];

function StatisticsPage() {
  useLanguage();
  const { data, isLoading, error, refetch } = useTrackerData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/statistics" });
  const range: RangeKey = search.range ?? "30";

  const view = useMemo(() => {
    if (!data) return null;
    const { ctx, today, logs, habits, categories, threshold, weekStartsOn } = data;
    const habitId = search.habit && habits.some((h) => h.id === search.habit) ? search.habit : null;
    const first = firstLogDate(logs) ?? today;
    const from = range === "all" ? first : addDays(today, -(Number(range) - 1));
    const days = dayStatsRange(ctx, from, today, habitId);
    const ma = movingAverage(days, 7);
    const daily = days.map((d, i) => ({ date: d.date, label: formatThaiDate(d.date, { short: true }).split(" ").slice(0, 2).join(" "), score: d.score, ma: ma[i] }));
    const weeks = byWeek(days, weekStartsOn).map((w) => ({ ...w, label: formatThaiDate(w.key, { short: true }).split(" ").slice(0, 2).join(" ") }));

    const thisWeekFrom = weekStart(today, weekStartsOn);
    const thisWeek = averageScore(dayStatsRange(ctx, thisWeekFrom, today, habitId));
    const lastWeek = averageScore(dayStatsRange(ctx, addDays(thisWeekFrom, -7), addDays(thisWeekFrom, -1), habitId));
    const t = parseISO(today);
    const thisMonth = averageScore(dayStatsRange(ctx, monthRange(t.y, t.m).from, today, habitId));
    const pm = prevMonth(t.y, t.m);
    const pr = monthRange(pm.y, pm.m);
    const lastMonth = averageScore(dayStatsRange(ctx, pr.from, pr.to, habitId));

    const radar = categoryScores(ctx, from, today).map((c) => ({
      name: categories.find((x) => x.id === c.categoryId)?.name ?? "",
      avg: c.avg ?? 0,
    }));

    const perHabit = habits
      .filter((h) => !h.archived || logs.some((l) => l.habit_id === h.id))
      .map((h) => ({ h, s: habitStat(ctx, h.id, from, today, today) }));
    const focus = habitId ? perHabit.filter((x) => x.h.id === habitId) : perHabit;
    const pie = [
      { name: tr("สำเร็จ"), value: focus.reduce((a, x) => a + x.s.successDays, 0) },
      { name: tr("ไม่ถึงเป้า"), value: focus.reduce((a, x) => a + x.s.missedDays, 0) },
      { name: tr("ไม่ได้บันทึก"), value: focus.reduce((a, x) => a + x.s.unrecordedDays, 0) },
    ];

    return {
      habitId, daily, weeks, radar, perHabit, pie,
      avg: averageScore(days),
      recorded: days.filter((d) => d.score !== null).length,
      streak: computeStreaks(days, habitId ? 100 : threshold, today),
      slope: trendSlope(days),
      thisWeek, lastWeek, thisMonth, lastMonth,
      insights: buildInsights(ctx, habits, today),
    };
  }, [data, search.habit, range, getLanguage()]);

  if (isLoading) return <PageLoading />;
  if (error || !data || !view) return <ErrorState error={error} onRetry={refetch} />;

  const noData = view.recorded === 0;
  const slopeText = view.slope === null ? tr("ข้อมูลยังไม่พอ") : view.slope > 0.05 ? tr("แนวโน้มดีขึ้น") : view.slope < -0.05 ? tr("แนวโน้มลดลง") : tr("ค่อนข้างคงที่");

  return (
    <div>
      <PageHeader
        title={tr("สถิติและกราฟ")}
        description={tr("วิเคราะห์จากวันที่บันทึกจริงเท่านั้น วันที่ไม่ได้บันทึกไม่ถูกนับเป็น 0")}
        actions={
          <>
            <HabitFilter habits={data.habits} value={view.habitId ?? "all"} onChange={(v) => navigate({ search: (p) => ({ ...p, habit: v === "all" ? undefined : v }) })} />
            <Select value={range} onValueChange={(v) => navigate({ search: (p) => ({ ...p, range: v as RangeKey }) })}>
              <SelectTrigger className="w-[9.5rem]" aria-label={tr("ช่วงเวลา")}><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(RANGES) as RangeKey[]).map((k) => <SelectItem key={k} value={k}>{tr(RANGES[k])}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard emphasis label={tr("คะแนนเฉลี่ย")} value={formatPct(view.avg)} hint={tr(RANGES[range])} icon={Percent} />
        <StatCard label={tr("วันที่บันทึก")} value={tr("{0} วัน", [view.recorded])} hint={tr(RANGES[range])} icon={CalendarCheck2} />
        <StatCard label={tr("Streak")} value={tr("{0} วัน", [view.streak.current])} hint={tr("สูงสุด {0} วัน", [view.streak.longest])} icon={Flame} />
        <StatCard label={tr("แนวโน้ม")} value={<span className="text-lg">{slopeText}</span>} hint={view.slope === null ? tr("บันทึกอย่างน้อย 3 วัน") : tr("{0}{1} คะแนน/วัน", [view.slope >= 0 ? "+" : "", formatNumber(view.slope, 2)])} icon={Activity} />
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">{tr("สัปดาห์นี้ เทียบ สัปดาห์ก่อน", [])}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{formatPct(view.thisWeek)} <span className="text-base font-normal text-muted-foreground">/ {formatPct(view.lastWeek)}</span></p>
          <p className="mt-1 text-xs"><Delta now={view.thisWeek} prev={view.lastWeek} /></p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">{tr("เดือนนี้ เทียบ เดือนก่อน", [])}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{formatPct(view.thisMonth)} <span className="text-base font-normal text-muted-foreground">/ {formatPct(view.lastMonth)}</span></p>
          <p className="mt-1 text-xs"><Delta now={view.thisMonth} prev={view.lastMonth} /></p>
        </div>
      </div>

      <Section className="mt-6" title={tr("คะแนนรายวัน")} description={tr("เส้นประคือค่าเฉลี่ยเคลื่อนที่ 7 วัน")}>
        {noData ? <ChartEmpty /> : (
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={view.daily} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} minTickGap={24} />
                <YAxis domain={[0, 100]} {...axisProps} />
                <Tooltip content={<ChartTip labelFormatter={(_, p) => formatThaiDate(String(p?.["date"]))} />} />
                <Line type="monotone" dataKey="score" name={tr("คะแนน")} stroke="var(--chart-1)" strokeWidth={2} connectNulls={false} dot={view.daily.length <= 45 ? { r: 2.5 } : false} />
                <Line type="monotone" dataKey="ma" name={tr("เฉลี่ย 7 วัน")} stroke="var(--chart-2)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section title={tr("เฉลี่ยรายสัปดาห์")}>
          {noData ? <ChartEmpty /> : (
            <div className="h-60">
              <ResponsiveContainer>
                <BarChart data={view.weeks} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="label" {...axisProps} minTickGap={16} />
                  <YAxis domain={[0, 100]} {...axisProps} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTip labelFormatter={(_, p) => tr("สัปดาห์ของ {0}", [formatThaiDate(String(p?.["key"]))])} />} />
                  <Bar dataKey="avg" name={tr("คะแนนเฉลี่ย")} fill="var(--chart-1)" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title={tr("ผลลัพธ์ตามวัน")} description={view.habitId ? tr("ของกิจวัตรที่เลือก") : tr("รวมทุกกิจวัตร")}>
          {view.pie.every((p) => p.value === 0) ? <ChartEmpty /> : (
            <div className="h-60">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={view.pie} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
                    {view.pie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                  </Pie>
                  <Tooltip content={<ChartTip suffix={tr(" วัน")} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground">
            {view.pie.map((p, i) => (
              <span key={p.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i] }} />{p.name} {p.value}</span>
            ))}
          </div>
        </Section>
        <Section title={tr("สมดุลแต่ละหมวด")} description={tr("คะแนนเฉลี่ยของหมวดในช่วงที่เลือก")}>
          {view.radar.length < 3 || noData ? <ChartEmpty text={tr("ต้องมีอย่างน้อย 3 หมวดที่มีข้อมูล")} /> : (
            <div className="h-60">
              <ResponsiveContainer>
                <RadarChart data={view.radar} outerRadius="72%">
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Radar dataKey="avg" name={tr("คะแนนเฉลี่ย")} stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.35} />
                  <Tooltip content={<ChartTip />} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Section className="lg:col-span-3" title={tr("สถิติแต่ละกิจวัตร")} description={tr("ความสม่ำเสมอ = วันที่สำเร็จ ÷ วันที่บันทึก")}>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr("กิจวัตร", [])}</TableHead>
                  <TableHead className="text-right">{tr("เฉลี่ย", [])}</TableHead>
                  <TableHead className="text-right">{tr("บันทึก", [])}</TableHead>
                  <TableHead className="text-right">{tr("สม่ำเสมอ", [])}</TableHead>
                  <TableHead className="text-right">{tr("Streak", [])}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {view.perHabit.map(({ h, s }) => (
                  <TableRow key={h.id} className={cn("cursor-pointer", view.habitId === h.id && "bg-muted")} onClick={() => navigate({ search: (p) => ({ ...p, habit: view.habitId === h.id ? undefined : h.id }) })}>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <HabitIcon icon={h.icon} color={h.color} className="size-7" />
                        <span className="font-medium">{h.name}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right"><ScorePill score={s.avg} /></TableCell>
                    <TableCell className="text-right">{s.loggedDays}/{s.scheduledDays}</TableCell>
                    <TableCell className="text-right">{formatPct(s.consistency)}</TableCell>
                    <TableCell className="text-right">{s.currentStreak} <span className="text-muted-foreground">/ {s.longestStreak}</span></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>
        <Section className="lg:col-span-2" title={tr("บทวิเคราะห์")} description={tr(RULES_NOTE)}>
          <InsightsList insights={view.insights} />
        </Section>
      </div>
    </div>
  );
}
