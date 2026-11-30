import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import type { ReactNode } from "react";
import { formatNumber } from "@/lib/habit-meta";

export const axisProps = {
  tick: { fontSize: 11, fill: "var(--muted-foreground)" },
  tickLine: false,
  axisLine: { stroke: "var(--border)" },
} as const;

export const gridProps = { stroke: "var(--border)", strokeDasharray: "3 3", vertical: false } as const;

interface TooltipPayload {
  name?: string;
  value?: number | string | null;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export function ChartTip({
  active, payload, label, labelFormatter, suffix = "%",
}: { active?: boolean; payload?: TooltipPayload[]; label?: ReactNode; labelFormatter?: (l: unknown, p?: Record<string, unknown>) => ReactNode; suffix?: string }) {
  useLanguage();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lift">
      <div className="mb-1 font-medium">{labelFormatter ? labelFormatter(label, payload[0]?.payload) : label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-semibold">{p.value === null || p.value === undefined ? tr("ไม่มีข้อมูล") : `${formatNumber(Number(p.value))}${suffix}`}</span>
        </div>
      ))}
    </div>
  );
}

export function ChartEmpty({ text = tr("ยังไม่มีข้อมูลในช่วงเวลานี้") }: { text?: string }) {
  useLanguage();
  return <div className="flex h-56 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">{text}</div>;
}
