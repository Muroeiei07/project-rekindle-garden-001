import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3, CalendarCheck2, CalendarDays, CalendarRange, FileText, LayoutDashboard, ListChecks, LogOut,
  Menu, Settings, Target,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-tracker-data";
import { cn } from "@/lib/utils";

export const NAV = [
  { to: "/dashboard", label: "Dashboard", th: "ภาพรวม", icon: LayoutDashboard },
  { to: "/tracker", label: "Daily Tracker", th: "บันทึกประจำวัน", icon: CalendarCheck2 },
  { to: "/calendar", label: "Calendar", th: "ปฏิทิน", icon: CalendarDays },
  { to: "/statistics", label: "Statistics", th: "สถิติและกราฟ", icon: BarChart3 },
  { to: "/report", label: "Monthly Report", th: "รายงานรายเดือน", icon: FileText },
  { to: "/yearly", label: "Yearly Analytics", th: "สถิติรายปี", icon: CalendarRange },
  { to: "/goals", label: "Goals", th: "เป้าหมาย", icon: Target },
  { to: "/habits", label: "Habit Management", th: "จัดการกิจวัตร", icon: ListChecks },
  { to: "/settings", label: "Settings", th: "ตั้งค่า", icon: Settings },
] as const;

const MOBILE_QUICK = ["/dashboard", "/tracker", "/calendar", "/statistics"];

function Brand() {
  useLanguage();
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">L</span>
      <span className="leading-tight">
        <span className="block font-display text-sm font-semibold tracking-wide">MY LIFE TRACKER</span>
        <span className="block text-[10px] font-medium tracking-[0.2em] text-brand-strong">PRO</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  useLanguage();
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((n) => {
        const active = path === n.to || path.startsWith(n.to + "/");
        return (
          <Link
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
              active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <n.icon className="size-4" />
            <span className="flex-1">{tr(n.th)}</span>
            
          </Link>
        );
      })}
    </nav>
  );
}

function UserMenu() {
  useLanguage();
  const profile = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const name = profile.data?.display_name ?? tr("ผู้ใช้");
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={tr("บัญชีผู้ใช้")}>
          <Avatar className="size-8">
            {profile.data?.avatar_url && <AvatarImage src={profile.data.avatar_url} alt={name} />}
            <AvatarFallback className="bg-brand-soft text-xs text-brand-foreground">{name.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="truncate">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings"><Settings /> {tr("ตั้งค่า", [])}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={signOut}>
          <LogOut /> {tr("ออกจากระบบ", [])}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  useLanguage();
  const [open, setOpen] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="min-h-screen bg-background">
      <aside className="no-print fixed inset-y-0 left-0 hidden w-64 flex-col border-r bg-sidebar p-4 lg:flex">
        <div className="mb-6 px-2 pt-1"><Brand /></div>
        <NavList />
        <div className="mt-auto rounded-xl bg-brand-soft p-3 text-xs text-brand-foreground">
          {tr("คะแนนเฉลี่ยคำนวณเฉพาะวันที่มีการบันทึกจริงเท่านั้น", [])}</div>
      </aside>
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur md:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={tr("เปิดเมนู")} onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <div className="lg:hidden"><Brand /></div>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 lg:pb-12">{children}</main>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.filter((n) => MOBILE_QUICK.includes(n.to)).map((n) => (
          <Link key={n.to} to={n.to} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px]", path === n.to ? "text-foreground" : "text-muted-foreground")}>
            <n.icon className={cn("size-5", path === n.to && "text-brand-strong")} />
            {n.th}
          </Link>
        ))}
        <Button variant="ghost" type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-muted-foreground">
          <Menu className="size-5" /> {tr("เมนูทั้งหมด", [])}</Button>
      </nav>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-4">
          <SheetHeader className="mb-4 p-0 text-left">
            <SheetTitle><Brand /></SheetTitle>
          </SheetHeader>
          <NavList onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
