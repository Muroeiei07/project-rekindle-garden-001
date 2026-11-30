import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading() {
  useLanguage();
  return (
    <div className="space-y-4" aria-busy="true" aria-label={tr("กำลังโหลด")}>
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

export function InlineLoading({ label = tr("กำลังโหลด…") }: { label?: string }) {
  useLanguage();
  return (
    <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  useLanguage();
  return (
    <div className="surface-card flex flex-col items-center gap-3 p-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h2 className="text-lg font-semibold">{tr("โหลดข้อมูลไม่สำเร็จ", [])}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{error?.message ?? tr("เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ")}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          {tr("ลองอีกครั้ง", [])}</Button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  useLanguage();
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="size-5" />
      </span>
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
