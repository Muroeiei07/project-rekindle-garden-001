import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { daysInMonth, toISO, weekdayNames, weekday } from "@/lib/dates";
import { scoreLevel, type DayStat } from "@/lib/scoring";
import { formatNumber } from "@/lib/habit-meta";
import { LEVEL_BG } from "@/components/app/score";
import { cn } from "@/lib/utils";

export function MonthCalendar({
  year, month, stats, today, onSelect, weekStartsOn = 1,
}: { year: number; month: number; stats: Map<string, DayStat>; today: string; onSelect: (d: string) => void; weekStartsOn?: 0 | 1 }) {
  useLanguage();
  const n = daysInMonth(year, month);
  const first = toISO(year, month, 1);
  const lead = (weekday(first) - weekStartsOn + 7) % 7;
  const headers = Array.from({ length: 7 }, (_, i) => weekdayNames(true)[(i + weekStartsOn) % 7]);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => toISO(year, month, i + 1))];
  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground">
        {headers.map((h) => <div key={h}>{h}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const s = stats.get(d);
          const future = d > today;
          const level = future ? "none" : scoreLevel(s?.score ?? null);
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelect(d)}
              aria-label={tr("{0} {1}", [d, s?.score != null ? tr("คะแนน {0}%", [formatNumber(s.score, 0)]) : tr("ไม่มีข้อมูล")])}
              className={cn(
                "relative flex aspect-square flex-col items-start justify-between rounded-xl p-1.5 text-left transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2",
                LEVEL_BG[level],
                future && "opacity-50",
                d === today && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
              )}
            >
              <span className="text-xs font-semibold sm:text-sm">{Number(d.slice(8))}</span>
              {s?.score != null && !future && (
                <span className="hidden text-[11px] font-medium opacity-90 sm:block">{formatNumber(s.score, 0)}%</span>
              )}
              {s?.perfect && !future && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-current" aria-label={tr("ครบทุกข้อ")} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
