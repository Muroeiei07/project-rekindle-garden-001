import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { beYear, nextMonth, prevMonth, monthNames } from "@/lib/dates";
import type { Habit } from "@/hooks/use-tracker-data";

export function yearOptions(minYear: number, maxYear: number): number[] {
  const out: number[] = [];
  for (let y = maxYear; y >= minYear; y--) out.push(y);
  return out;
}

export function MonthYearPicker({
  year, month, onChange, minYear, maxYear,
}: { year: number; month: number; onChange: (y: number, m: number) => void; minYear: number; maxYear: number }) {
  useLanguage();
  const prev = prevMonth(year, month);
  const next = nextMonth(year, month);
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="icon" aria-label={tr("เดือนก่อนหน้า")} disabled={prev.y < minYear} onClick={() => onChange(prev.y, prev.m)}>
        <ChevronLeft />
      </Button>
      <Select value={String(month)} onValueChange={(v) => onChange(year, Number(v))}>
        <SelectTrigger className="w-[8.5rem]" aria-label={tr("เลือกเดือน")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {monthNames().map((name, i) => (
            <SelectItem key={i} value={String(i + 1)}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <YearSelect year={year} onChange={(y) => onChange(y, month)} minYear={minYear} maxYear={maxYear} />
      <Button variant="outline" size="icon" aria-label={tr("เดือนถัดไป")} disabled={next.y > maxYear} onClick={() => onChange(next.y, next.m)}>
        <ChevronRight />
      </Button>
    </div>
  );
}

export function YearSelect({ year, onChange, minYear, maxYear }: { year: number; onChange: (y: number) => void; minYear: number; maxYear: number }) {
  useLanguage();
  return (
    <Select value={String(year)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger className="w-[6.5rem]" aria-label={tr("เลือกปี")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {yearOptions(minYear, maxYear).map((y) => (
          <SelectItem key={y} value={String(y)}>{beYear(y)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function HabitFilter({ habits, value, onChange, allLabel = tr("ทุกกิจวัตร") }: { habits: Habit[]; value: string; onChange: (v: string) => void; allLabel?: string }) {
  useLanguage();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[12rem]" aria-label={tr("กรองตามกิจวัตร")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {habits.map((h) => (
          <SelectItem key={h.id} value={h.id}>{h.name}{h.archived ? tr(" (เก็บถาวร)") : ""}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
