import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { scoreLevel, type ScoreLevel } from "@/lib/scoring";
import { formatNumber } from "@/lib/habit-meta";
import { cn } from "@/lib/utils";

export const LEVEL_BG: Record<ScoreLevel, string> = {
  excellent: "bg-score-excellent text-primary-foreground",
  good: "bg-score-good text-brand-foreground",
  mid: "bg-score-mid text-brand-foreground",
  low: "bg-score-low text-destructive-foreground",
  none: "bg-score-none text-muted-foreground",
};

export const LEVEL_LABEL: Record<ScoreLevel, string> = {
  excellent: "90–100%",
  good: "70–89%",
  mid: "40–69%",
  low: "0–39%",
  none: "ไม่มีข้อมูล",
};

export function ScoreLegend({ className }: { className?: string }) {
  useLanguage();
  return (
    <div className={cn("flex flex-wrap items-center gap-3 text-xs text-muted-foreground", className)}>
      {(["excellent", "good", "mid", "low", "none"] as ScoreLevel[]).map((l) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className={cn("size-3 rounded-[4px]", LEVEL_BG[l])} />
          {tr(LEVEL_LABEL[l])}
        </span>
      ))}
    </div>
  );
}

export function ScorePill({ score, className }: { score: number | null; className?: string }) {
  useLanguage();
  const level = scoreLevel(score);
  return (
    <span className={cn("inline-flex min-w-12 justify-center rounded-full px-2 py-0.5 text-xs font-semibold", LEVEL_BG[level], className)}>
      {score === null ? "–" : `${formatNumber(score, 0)}%`}
    </span>
  );
}

export function ScoreRing({ score, size = 132, label }: { score: number | null; size?: number; label?: string }) {
  useLanguage();
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score === null ? 0 : Math.max(0, Math.min(100, score));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--brand-strong)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(.2,.7,.2,1)" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-display text-3xl font-semibold">{score === null ? "–" : `${formatNumber(score, 0)}`}</span>
        <span className="text-[11px] text-muted-foreground">{label ?? (score === null ? tr("ยังไม่บันทึก") : tr("คะแนน"))}</span>
      </div>
    </div>
  );
}
