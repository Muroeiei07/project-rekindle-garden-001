import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";

import { PageHeader } from "@/components/app/page-header";
import { ErrorState, PageLoading } from "@/components/app/states";
import { DayEditor } from "@/components/app/day-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTrackerData } from "@/hooks/use-tracker-data";
import { addDays, formatThaiDate } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/tracker")({
  validateSearch: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("บันทึกประจำวัน | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("บันทึกกิจวัตรประจำวันและหมายเหตุของคุณ") },
      { property: "og:title", content: tr("บันทึกประจำวัน | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("บันทึกกิจวัตรประจำวันและหมายเหตุของคุณ") },
    ],
  }),
  component: TrackerPage,
});

function TrackerPage() {
  useLanguage();
  const { data, isLoading, error, refetch } = useTrackerData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/tracker" });
  if (isLoading) return <PageLoading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const date = search.date && search.date <= data.today ? search.date : data.today;
  const go = (d: string) => navigate({ search: { date: d === data.today ? undefined : d } });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={tr("บันทึกประจำวัน")}
        description={formatThaiDate(date, { weekday: true }) + (date === data.today ? tr(" · วันนี้") : "")}
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" aria-label={tr("วันก่อนหน้า")} onClick={() => go(addDays(date, -1))}><ChevronLeft /></Button>
            <Input type="date" value={date} max={data.today} onChange={(e) => e.target.value && go(e.target.value)} className="w-[10.5rem]" aria-label={tr("เลือกวันที่")} />
            <Button variant="outline" size="icon" aria-label={tr("วันถัดไป")} disabled={date >= data.today} onClick={() => go(addDays(date, 1))}><ChevronRight /></Button>
            {date !== data.today && <Button variant="secondary" onClick={() => go(data.today)}>{tr("วันนี้", [])}</Button>}
          </div>
        }
      />
      <DayEditor data={data} date={date} />
      <p className="mt-4 text-center text-xs text-muted-foreground">
        {tr("กิจวัตรที่ยังไม่บันทึกจะไม่มีคะแนนและไม่ถูกนำมาคำนวณ · กด \"ไม่ได้ทำ\" เพื่อบันทึกว่าไม่สำเร็จ (0 คะแนน)", [])}</p>
    </div>
  );
}
