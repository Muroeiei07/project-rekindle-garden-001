import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { eachDay, formatThaiDate, monthNames, weekStart, yearRange } from "@/lib/dates";
import { scoreLevel, type DayStat } from "@/lib/scoring";
import { formatNumber } from "@/lib/habit-meta";
import { LEVEL_BG } from "@/components/app/score";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** GitHub-style yearly heatmap: one column per week. */
export function YearHeatmap({ year, stats, today, onSelect }: { year: number; stats: Map<string, DayStat>; today: string; onSelect?: (d: string) => void }) {
  useLanguage();
  const { from, to } = yearRange(year);
  const start = weekStart(from, 1);
  const days = eachDay(start, to);
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const monthLabels = weeks.map((w, i) => {
    const firstOfMonth = w.find((d) => d.endsWith("-01") && d >= from);
    return firstOfMonth ? { i, label: monthNames(true)[Number(firstOfMonth.slice(5, 7)) - 1] } : null;
  });
  return (
    <TooltipProvider delayDuration={80}>
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-[3px] pl-10 text-[10px] text-muted-foreground">
            {weeks.map((_, i) => (
              <div key={i} className="w-[11px] shrink-0 overflow-visible whitespace-nowrap">{monthLabels[i]?.label ?? ""}</div>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-9 flex-col gap-[3px] text-[8px] text-muted-foreground">
              {[weekdayNames(true)[1], "", weekdayNames(true)[3], "", weekdayNames(true)[5], "", ""].map((l, i) => <div key={i} className="h-[11px] leading-[11px]">{l}</div>)}
            </div>
            {weeks.map((w, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {w.map((d) => {
                  const outside = d < from || d > to;
                  const s = stats.get(d);
                  const level = outside || d > today ? "none" : scoreLevel(s?.score ?? null);
                  return (
                    <Tooltip key={d}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          disabled={outside}
                          onClick={() => onSelect?.(d)}
                          aria-label={formatThaiDate(d)}
                          className={cn("size-[11px] rounded-[3px]", LEVEL_BG[level], outside && "invisible")}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        <div className="text-xs">
                          {formatThaiDate(d, { weekday: true })}
                          <br />
                          {s?.score != null ? tr("คะแนน {0}% · สำเร็จ {1}/{2}", [formatNumber(s.score), s.completed, s.scheduled]) : tr("ไม่มีข้อมูล")}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

