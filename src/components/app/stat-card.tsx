import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface Props {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  to?: string;
  search?: Record<string, unknown> | undefined;
  onClick?: () => void;
  emphasis?: boolean;
}

export function StatCard({ label, value, hint, icon: Icon, to, search, onClick, emphasis }: Props) {
  useLanguage();
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-xs font-medium", emphasis ? "text-brand-foreground/80" : "text-muted-foreground")}>{label}</span>
        {Icon && <Icon className={cn("size-4", emphasis ? "text-brand-foreground/70" : "text-muted-foreground")} />}
      </div>
      <div className="mt-2 font-display text-2xl font-semibold leading-tight md:text-[1.7rem]">{value}</div>
      {hint && (
        <div className={cn("mt-1 flex items-center gap-1 text-xs", emphasis ? "text-brand-foreground/75" : "text-muted-foreground")}>
          <span className="line-clamp-1">{hint}</span>
          {(to || onClick) && <ChevronRight className="ml-auto size-3.5 shrink-0 opacity-60" />}
        </div>
      )}
    </>
  );
  const cls = cn(
    "block rounded-2xl border p-4 text-left transition-all animate-rise",
    emphasis ? "border-transparent bg-brand text-brand-foreground" : "surface-card",
    (to || onClick) && "hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  );
  if (to)
    return (
      <Link to={to} search={search as never} className={cls}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cn(cls, "w-full")}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}
