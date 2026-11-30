import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { z } from "zod";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, CalendarCheck2, Flame, Printer, Trophy } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { ErrorState, PageLoading } from "@/components/app/states";
import { MonthYearPicker } from "@/components/app/pickers";
import { ScorePill, ScoreRing } from "@/components/app/score";
import { InsightsList, RULES_NOTE } from "@/components/app/insights-panel";
import { ChartEmpty, ChartTip, axisProps, gridProps } from "@/components/app/chart-kit";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useNotes, useTrackerData } from "@/hooks/use-tracker-data";
import { formatMonthYear, formatThaiDate, monthRange, parseISO, prevMonth } from "@/lib/dates";
import { averageScore, categoryScores, computeStreaks, dayStatsRange, firstLogDate, habitStat } from "@/lib/scoring";
import { buildInsights } from "@/lib/insights";
import { formatNumber, formatPct, formatTarget, HabitIcon } from "@/lib/habit-meta";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  y: z.number().int().min(2000).max(2100).optional(),
  m: z.number().int().min(1).max(12).optional(),
});

export const Route = createFileRoute("/_authenticated/report")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("รายงานรายเดือน | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("สรุปผลกิจวัตรทั้งเดือน เทียบกับเดือนก่อน พร้อมพิมพ์หรือบันทึกเป็น PDF") },
      { property: "og:title", content: tr("รายงานรายเดือน | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("สรุปผลกิจวัตรทั้งเดือน เทียบกับเดือนก่อน พร้อมพิมพ์หรือบันทึกเป็น PDF") },
    ],
  }),
  component: ReportPage,
});

function DeltaText({ now, prev }: { now: number | null; prev: number | null }) {
  useLanguage();
  if (now === null || prev === null) return null;
  const d = Math.round((now - prev) * 10) / 10;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", d >= 0 ? "text-success" : "text-destructive")}>
      {d >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {d >= 0 ? "+" : ""}{formatNumber(d)}
    </span>
  );
}

function ReportPage() {
  useLanguage();
  const { data, isLoading, error, refetch } = useTrackerData();
  const notes = useNotes();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/report" });

  const view = useMemo(() => {
    if (!data) return null;
    const { ctx, today, habits, categories, threshold } = data;
    const t = parseISO(today);
    const y = search.y ?? t.y;
    const m = search.m ?? t.m;
    const { from, to } = monthRange(y, m);
    const end = to < today ? to : today;
    const days = from <= end ? dayStatsRange(ctx, from, end) : [];
    const pm = prevMonth(y, m);
    const pr = monthRange(pm.y, pm.m);
    const prevDays = pr.from <= today ? dayStatsRange(ctx, pr.from, pr.to < today ? pr.to : today) : [];
    const safeEnd = end < from ? from : end;
    const rows = habits
      .map((h) => ({ h, s: habitStat(ctx, h.id, from, safeEnd, today), p: habitStat(ctx, h.id, pr.from, pr.to, today) }))
      .filter((x) => !x.h.archived || x.s.loggedDays > 0);
    const cats = categoryScores(ctx, from, safeEnd).map((c) => ({
      cat: categories.find((x) => x.id === c.categoryId),
      avg: c.avg,
      prev: categoryScores(ctx, pr.from, pr.to).find((x) => x.categoryId === c.categoryId)?.avg ?? null,
    }));
    const chart = dayStatsRange(ctx, from, to).map((d) => ({ date: d.date, label: String(Number(d.date.slice(8))), score: d.date <= today ? d.score : null }));
    const ranked = days.filter((d) => d.score !== null).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return {
      y, m, rows, cats, chart,
      avg: averageScore(days),
      prevAvg: averageScore(prevDays),
      recorded: days.filter((d) => d.score !== null).length,
      prevRecorded: prevDays.filter((d) => d.score !== null).length,
      perfect: days.filter((d) => d.perfect).length,
      streak: computeStreaks(days, threshold, today),
      bestDay: ranked[0] ?? null,
      worstDay: ranked.length > 1 ? ranked[ranked.length - 1]! : null,
      totalDays: days.length,
      from, to,
      insights: buildInsights(ctx, habits, end < from ? today : end, 30),
      minYear: Math.min(parseISO(firstLogDate(data.logs) ?? today).y, t.y),
      maxYear: t.y,
    };
  }, [data, search.y, search.m, getLanguage()]);

  if (isLoading) return <PageLoading />;
  if (error || !data || !view) return <ErrorState error={error} onRetry={refetch} />;

  const monthNotes = (notes.data ?? []).filter((n) => n.note_date >= view.from && n.note_date <= view.to && n.note.trim());

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={tr("รายงานรายเดือน")}
        description={`${formatMonthYear(view.y, view.m)} · ${data.profile.display_name ?? ""}`}
        actions={
          <>
            <MonthYearPicker year={view.y} month={view.m} onChange={(y, m) => navigate({ search: { y, m } })} minYear={view.minYear} maxYear={view.maxYear} />
            <Button variant="outline" onClick={() => window.print()}><Printer /> {tr("พิมพ์ / PDF", [])}</Button>
          </>
        }
      />

      <section className="surface-card animate-rise grid gap-6 p-5 md:grid-cols-[auto_1fr] md:items-center">
        <div className="flex justify-center"><ScoreRing score={view.avg} label={tr("เฉลี่ยทั้งเดือน")} /></div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">{tr("เทียบเดือนก่อน", [])}</p>
            <p className="mt-1 font-display text-xl font-semibold">{formatPct(view.prevAvg)}</p>
            <DeltaText now={view.avg} prev={view.prevAvg} />
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarCheck2 className="size-3.5" /> {tr("วันที่บันทึก", [])}</p>
            <p className="mt-1 font-display text-xl font-semibold">{tr("{0}/{1} วัน", [view.recorded, view.totalDays])}</p>
            <span className="text-xs text-muted-foreground">{tr("เดือนก่อน {0} วัน", [view.prevRecorded])}</span>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><Trophy className="size-3.5" /> {tr("ทำครบทุกข้อ", [])}</p>
            <p className="mt-1 font-display text-xl font-semibold">{tr("{0} วัน", [view.perfect])}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><Flame className="size-3.5" /> {tr("Streak สูงสุด", [])}</p>
            <p className="mt-1 font-display text-xl font-semibold">{tr("{0} วัน", [view.streak.longest])}</p>
            <span className="text-xs text-muted-foreground">{tr("เกณฑ์ ≥{0}%", [data.threshold])}</span>
          </div>
          <div className="col-span-2">
            <p className="text-xs text-muted-foreground">{tr("วันที่ดีที่สุด", [])}</p>
            <p className="mt-1 text-sm font-medium">{view.bestDay ? `${formatThaiDate(view.bestDay.date, { weekday: true })} · ${formatPct(view.bestDay.score)}` : "–"}</p>
          </div>
          <div className="col-span-2">
            <p className="text-xs text-muted-foreground">{tr("วันที่ควรปรับปรุง", [])}</p>
            <p className="mt-1 text-sm font-medium">{view.worstDay ? `${formatThaiDate(view.worstDay.date, { weekday: true })} · ${formatPct(view.worstDay.score)}` : "–"}</p>
          </div>
        </div>
      </section>

      <Section className="mt-6" title={tr("คะแนนรายวันตลอดเดือน")}>
        {view.recorded === 0 ? <ChartEmpty /> : (
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={view.chart} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} interval={1} />
                <YAxis domain={[0, 100]} {...axisProps} />
                <Tooltip cursor={{ fill: "var(--muted)" }} content={<ChartTip labelFormatter={(_, p) => formatThaiDate(String(p?.["date"]), { weekday: true })} />} />
                <Bar dataKey="score" name={tr("คะแนน")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Section>

      <Section className="mt-6 print-break" title={tr("ผลแต่ละกิจวัตร")} description={tr("เทียบคะแนนเฉลี่ยกับเดือนก่อน")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("กิจวัตร", [])}</TableHead>
                <TableHead>{tr("เป้าหมาย", [])}</TableHead>
                <TableHead className="text-right">{tr("เฉลี่ย", [])}</TableHead>
                <TableHead className="text-right">{tr("เดือนก่อน", [])}</TableHead>
                <TableHead className="text-right">{tr("สำเร็จ", [])}</TableHead>
                <TableHead className="text-right">{tr("ไม่ได้บันทึก", [])}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.rows.map(({ h, s, p }) => (
                <TableRow key={h.id}>
                  <TableCell>
                    <span className="flex items-center gap-2.5"><HabitIcon icon={h.icon} color={h.color} className="size-7" /><span className="font-medium">{h.name}</span></span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatTarget(h)}</TableCell>
                  <TableCell className="text-right"><ScorePill score={s.avg} /></TableCell>
                  <TableCell className="text-right"><span className="mr-1.5 text-muted-foreground">{formatPct(p.avg)}</span><DeltaText now={s.avg} prev={p.avg} /></TableCell>
                  <TableCell className="text-right">{s.successDays}/{s.loggedDays}</TableCell>
                  <TableCell className="text-right">{s.unrecordedDays}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Section title={tr("ตามหมวดหมู่")}>
          <ul className="space-y-3">
            {view.cats.map(({ cat, avg, prev }) => (
              <li key={cat?.id ?? Math.random()}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium">{cat?.name}</span>
                  <span className="flex items-center gap-2"><DeltaText now={avg} prev={prev} /><span className="font-semibold">{formatPct(avg)}</span></span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-chart-1 transition-all" style={{ width: `${avg ?? 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
        <Section title={tr("บทวิเคราะห์")} description={tr(RULES_NOTE)}>
          <InsightsList insights={view.insights} />
        </Section>
      </div>

      <Section className="mt-6" title={tr("บันทึกประจำวัน")} description={tr("หมายเหตุที่คุณเขียนไว้ในเดือนนี้")}>
        {monthNotes.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{tr("ไม่มีหมายเหตุในเดือนนี้", [])}</p>
        ) : (
          <ul className="space-y-2.5">
            {monthNotes.map((n) => (
              <li key={n.id} className="rounded-xl border p-3">
                <p className="text-xs font-medium text-muted-foreground">{formatThaiDate(n.note_date, { weekday: true })}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{n.note}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
