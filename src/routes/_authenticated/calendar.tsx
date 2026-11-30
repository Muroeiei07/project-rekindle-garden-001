import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { CalendarCheck2, CalendarDays, Flame, Trophy } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ErrorState, PageLoading } from "@/components/app/states";
import { MonthCalendar } from "@/components/app/month-calendar";
import { ScoreLegend, ScorePill } from "@/components/app/score";
import { HabitFilter, MonthYearPicker } from "@/components/app/pickers";
import { DayDialog } from "@/components/app/day-dialog";
import { useTrackerData } from "@/hooks/use-tracker-data";
import { formatMonthYear, formatThaiDate, monthRange, parseISO } from "@/lib/dates";
import { averageScore, computeStreaks, dayStatsRange, firstLogDate } from "@/lib/scoring";
import { formatNumber, formatPct } from "@/lib/habit-meta";

const searchSchema = z.object({
  y: z.number().int().min(2000).max(2100).optional(),
  m: z.number().int().min(1).max(12).optional(),
  habit: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/calendar")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("ปฏิทิน | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("ปฏิทินคะแนนรายวัน ดูวันที่ทำได้ดีและวันที่ควรปรับปรุงในแต่ละเดือน") },
      { property: "og:title", content: tr("ปฏิทิน | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("ปฏิทินคะแนนรายวัน ดูวันที่ทำได้ดีและวันที่ควรปรับปรุงในแต่ละเดือน") },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  useLanguage();
  const { data, isLoading, error, refetch } = useTrackerData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/calendar" });
  const [selected, setSelected] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const t = parseISO(data.today);
    const y = search.y ?? t.y;
    const m = search.m ?? t.m;
    const habitId = search.habit && data.habits.some((h) => h.id === search.habit) ? search.habit : null;
    const { from, to } = monthRange(y, m);
    const end = to < data.today ? to : data.today;
    const days = dayStatsRange(data.ctx, from, to, habitId);
    const past = days.filter((d) => d.date <= end);
    const stats = new Map(days.map((d) => [d.date, d]));
    const recorded = past.filter((d) => d.score !== null);
    const best = [...recorded].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 5);
    const minYear = parseISO(firstLogDate(data.logs) ?? data.today).y;
    return {
      y, m, habitId, stats,
      avg: averageScore(past),
      recorded: recorded.length,
      perfect: past.filter((d) => d.perfect).length,
      streak: computeStreaks(past, habitId ? 100 : data.threshold, data.today),
      best,
      minYear: Math.min(minYear, t.y),
      maxYear: t.y,
    };
  }, [data, search.y, search.m, search.habit, getLanguage()]);

  if (isLoading) return <PageLoading />;
  if (error || !data || !view) return <ErrorState error={error} onRetry={refetch} />;

  const setMonth = (y: number, m: number) => navigate({ search: (p) => ({ ...p, y, m }) });
  const setHabit = (v: string) => navigate({ search: (p) => ({ ...p, habit: v === "all" ? undefined : v }) });

  return (
    <div>
      <PageHeader
        title={tr("ปฏิทิน")}
        description={tr("{0} · แตะวันที่เพื่อดูหรือแก้ไข", [formatMonthYear(view.y, view.m)])}
        actions={
          <>
            <HabitFilter habits={data.habits} value={view.habitId ?? "all"} onChange={setHabit} />
            <MonthYearPicker year={view.y} month={view.m} onChange={setMonth} minYear={view.minYear} maxYear={view.maxYear} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard emphasis label={tr("เฉลี่ยเดือนนี้")} value={formatPct(view.avg)} hint={tr("เฉพาะวันที่บันทึก")} icon={CalendarDays} />
        <StatCard label={tr("วันที่บันทึก")} value={tr("{0} วัน", [view.recorded])} hint={tr("ในเดือนที่เลือก")} icon={CalendarCheck2} />
        <StatCard label={tr("วันที่ทำครบทุกข้อ")} value={tr("{0} วัน", [view.perfect])} hint={tr("ทุกกิจวัตรที่ตั้งไว้ถึงเป้า")} icon={Trophy} />
        <StatCard label={tr("Streak สูงสุด")} value={tr("{0} วัน", [view.streak.longest])} hint={view.habitId ? tr("วันที่ทำครบ 100%") : tr("เกณฑ์ ≥{0}%", [data.threshold])} icon={Flame} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section className="lg:col-span-2" title={formatMonthYear(view.y, view.m)} actions={<ScoreLegend className="hidden md:flex" />}>
          <MonthCalendar year={view.y} month={view.m} stats={view.stats} today={data.today} onSelect={setSelected} weekStartsOn={data.weekStartsOn} />
          <ScoreLegend className="mt-4 md:hidden" />
        </Section>
        <Section title={tr("วันที่ทำได้ดีที่สุด")} description={tr("5 อันดับแรกของเดือน")}>
          {view.best.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{tr("ยังไม่มีข้อมูลในเดือนนี้", [])}</p>
          ) : (
            <ul className="space-y-2">
              {view.best.map((d) => (
                <li key={d.date}>
                  <button type="button" onClick={() => setSelected(d.date)} className="flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted">
                    <span>
                      <span className="block font-medium">{formatThaiDate(d.date, { short: true })}</span>
                      <span className="text-xs text-muted-foreground">{tr("สำเร็จ {0}/{1} · บันทึก {2} รายการ", [d.completed, d.scheduled, formatNumber(d.logged, 0)])}</span>
                    </span>
                    <ScorePill score={d.score} />
                  </button>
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
