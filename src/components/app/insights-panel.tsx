import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { Info, TrendingDown, TrendingUp } from "lucide-react";

import type { Insight } from "@/lib/insights";
import { cn } from "@/lib/utils";

const TONE = {
  positive: { icon: TrendingUp, cls: "bg-brand-soft text-success" },
  negative: { icon: TrendingDown, cls: "bg-destructive/10 text-destructive" },
  neutral: { icon: Info, cls: "bg-muted text-muted-foreground" },
};

export function InsightsList({ insights }: { insights: Insight[] }) {
  useLanguage();
  return (
    <ul className="space-y-2.5">
      {insights.map((ins, i) => {
        const t = TONE[ins.tone];
        return (
          <li key={i} className="flex gap-3 rounded-xl border p-3">
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", t.cls)}>
              <t.icon className="size-4" />
            </span>
            <div>
              <p className="text-sm font-medium">{ins.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{ins.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export const RULES_NOTE = "วิเคราะห์ด้วยกฎทางสถิติจากข้อมูลที่คุณบันทึกจริง (ไม่ได้ใช้ AI)";
