import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, Pencil, Plus, Target, Trash2, Trophy } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { EmptyState, ErrorState, PageLoading } from "@/components/app/states";
import { ScorePill } from "@/components/app/score";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  useAchievements, useDeleteGoal, useGoals, useRecordAchievements, useSaveGoal, useSaveHabit, useTrackerData,
  type Goal, type TrackerData,
} from "@/hooks/use-tracker-data";
import { addDays, formatThaiDate } from "@/lib/dates";
import { averageScore, dayStatsRange } from "@/lib/scoring";
import { suggestGoals } from "@/lib/insights";
import { currentPeriod, isGoalMet, PERIOD_LABELS, previousPeriod, type GoalPeriod } from "@/lib/goal-periods";
import { formatNumber, formatPct, HabitIcon } from "@/lib/habit-meta";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("เป้าหมาย | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("ตั้งเป้าหมายรายวันถึงรายปี ติดตามความคืบหน้า และดูประวัติความสำเร็จ") },
      { property: "og:title", content: tr("เป้าหมาย | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("ตั้งเป้าหมายรายวันถึงรายปี ติดตามความคืบหน้า และดูประวัติความสำเร็จ") },
    ],
  }),
  component: GoalsPage,
});

function periodScore(data: TrackerData, habitId: string | null, from: string, to: string): number | null {
  const end = to < data.today ? to : data.today;
  if (from > end) return null;
  return averageScore(dayStatsRange(data.ctx, from, end, habitId));
}

type Draft = { id?: string; title: string; period: GoalPeriod; target_percent: number; habit_id: string | null; active: boolean };
const EMPTY: Draft = { title: "", period: "monthly", target_percent: 80, habit_id: null, active: true };

function GoalsPage() {
  useLanguage();
  const tracker = useTrackerData();
  const goals = useGoals();
  const achievements = useAchievements();
  const save = useSaveGoal();
  const del = useDeleteGoal();
  const record = useRecordAchievements();
  const saveHabit = useSaveHabit();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<Goal | null>(null);
  const data = tracker.data;

  const rows = useMemo(() => {
    if (!data || !goals.data) return [];
    return goals.data.map((g) => {
      const cur = currentPeriod(g.period, data.today, data.weekStartsOn);
      const prev = previousPeriod(g.period, data.today, data.weekStartsOn);
      const score = periodScore(data, g.habit_id, cur.from, cur.to);
      const prevScore = periodScore(data, g.habit_id, prev.from, prev.to);
      return { g, cur, prev, score, prevScore, habit: data.habits.find((h) => h.id === g.habit_id) ?? null };
    });
  }, [data, goals.data, getLanguage()]);

  // Record achievements for finished periods once, after data loads.
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current || !achievements.data || rows.length === 0) return;
    recorded.current = true;
    const have = new Set(achievements.data.map((a) => `${a.goal_id}:${a.period_start}`));
    const pending = rows
      .filter((r) => r.g.active && isGoalMet(r.prevScore, Number(r.g.target_percent)) && !have.has(`${r.g.id}:${r.prev.from}`) && r.prev.from >= r.g.created_at.slice(0, 10))
      .map((r) => ({ goal_id: r.g.id, period_start: r.prev.from, period_end: r.prev.to, score: r.prevScore ?? 0 }));
    if (pending.length) record.mutate(pending);
  }, [rows, achievements.data, record]);

  const suggestions = useMemo(() => {
    if (!data) return [];
    return suggestGoals(data.ctx, data.habits, addDays(data.today, -29), data.today, data.today);
  }, [data, getLanguage()]);

  if (tracker.isLoading || goals.isLoading) return <PageLoading />;
  if (tracker.error || goals.error || !data) return <ErrorState error={tracker.error ?? (goals.error as Error | null)} onRetry={() => { tracker.refetch(); goals.refetch(); }} />;

  const submit = () => {
    if (!draft || !draft.title.trim()) return;
    const payload = { title: draft.title.trim(), period: draft.period, target_percent: draft.target_percent, habit_id: draft.habit_id, active: draft.active };
    save.mutate(draft.id ? { id: draft.id, ...payload } : payload, { onSuccess: () => setDraft(null) });
  };

  const goalTitle = (id: string) => goals.data?.find((g) => g.id === id)?.title ?? tr("เป้าหมายที่ลบแล้ว");

  return (
    <div>
      <PageHeader
        title={tr("เป้าหมาย")}
        description={tr("คะแนนเป้าหมายคำนวณจากค่าเฉลี่ยของวันที่บันทึกในช่วงเวลานั้น")}
        actions={<Button onClick={() => setDraft({ ...EMPTY })}><Plus /> {tr("เพิ่มเป้าหมาย", [])}</Button>}
      />

      {rows.length === 0 ? (
        <EmptyState
          title={tr("ยังไม่มีเป้าหมาย")}
          description={tr("ตั้งเป้าหมาย เช่น ทำคะแนนเฉลี่ยรายเดือนให้ได้ 80% หรือออกกำลังกายให้ได้ 90% ของสัปดาห์")}
          action={<Button onClick={() => setDraft({ ...EMPTY })}><Plus /> {tr("เพิ่มเป้าหมายแรก", [])}</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ g, cur, score, prevScore, habit }) => {
            const target = Number(g.target_percent);
            const met = isGoalMet(score, target);
            return (
              <article key={g.id} className={`surface-card animate-rise flex flex-col p-4 ${g.active ? "" : "opacity-60"}`}>
                <div className="flex items-start gap-3">
                  {habit ? <HabitIcon icon={habit.icon} color={habit.color} /> : <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-strong"><Target className="size-5" /></span>}
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-snug">{g.title}</h3>
                    <p className="text-xs text-muted-foreground">{tr(PERIOD_LABELS[g.period])} · {habit ? habit.name : tr("คะแนนรวมทุกกิจวัตร")}</p>
                  </div>
                  {met && <Badge className="shrink-0">{tr("ถึงเป้าแล้ว", [])}</Badge>}
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <span className="font-display text-3xl font-semibold">{formatPct(score)}</span>
                  <span className="text-sm text-muted-foreground">{tr("เป้า {0}%", [formatNumber(target, 0)])}</span>
                </div>
                <Progress className="mt-2" value={score === null ? 0 : Math.min(100, (score / target) * 100)} aria-label={tr("ความคืบหน้า")} />
                <p className="mt-2 text-xs text-muted-foreground">
                  {tr("{0} {1}รอบก่อน {2}", [g.period === "daily" ? formatThaiDate(cur.from, { short: true }) : `${formatThaiDate(cur.from, { short: true })} – ${formatThaiDate(cur.to, { short: true })}`, " · ", formatPct(prevScore)])}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={g.active} onCheckedChange={(v) => save.mutate({ id: g.id, title: g.title, period: g.period, target_percent: target, habit_id: g.habit_id, active: v })} aria-label={tr("เปิดใช้งาน")} />
                    {g.active ? tr("ใช้งานอยู่") : tr("ปิดไว้")}
                  </label>
                  <span className="flex gap-1">
                    <Button variant="ghost" size="icon" aria-label={tr("แก้ไข")} onClick={() => setDraft({ id: g.id, title: g.title, period: g.period, target_percent: target, habit_id: g.habit_id, active: g.active })}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label={tr("ลบ")} onClick={() => setToDelete(g)}><Trash2 /></Button>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title={tr("ประวัติความสำเร็จ")} description={tr("บันทึกอัตโนมัติเมื่อรอบที่จบแล้วถึงเป้า")}>
          {(achievements.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{tr("ยังไม่มีรอบที่ถึงเป้า", [])}</p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {(achievements.data ?? []).map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border px-3 py-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"><Trophy className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{goalTitle(a.goal_id)}</span>
                    <span className="text-xs text-muted-foreground">{formatThaiDate(a.period_start, { short: true })}{a.period_end !== a.period_start ? ` – ${formatThaiDate(a.period_end, { short: true })}` : ""}</span>
                  </span>
                  <ScorePill score={Number(a.score)} />
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={tr("คำแนะนำการปรับเป้า")} description={tr("จากผลงาน 30 วันล่าสุด (กฎทางสถิติ ไม่ใช่ AI)")}>
          {suggestions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{tr("เป้าหมายของกิจวัตรตอนนี้เหมาะสมดีแล้ว", [])}</p>
          ) : (
            <ul className="space-y-2.5">
              {suggestions.map((s) => {
                const h = data.habits.find((x) => x.id === s.habitId);
                return (
                  <li key={s.habitId} className="flex items-start gap-3 rounded-xl border p-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Lightbulb className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{s.habitName}: {formatNumber(s.currentTarget)} → {formatNumber(s.suggestedTarget)} {s.unit ?? ""}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{s.reason}</p>
                    </div>
                    {h && (
                      <Button size="sm" variant="outline" disabled={saveHabit.isPending} onClick={() => saveHabit.mutate({ id: h.id, category_id: h.category_id, name: h.name, target: s.suggestedTarget })}>
                        {tr("ใช้เป้านี้", [])}</Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{draft?.id ? tr("แก้ไขเป้าหมาย") : tr("เพิ่มเป้าหมาย")}</DialogTitle>
            <DialogDescription>{tr("เป้าหมายจะถึงเมื่อคะแนนเฉลี่ยของรอบนั้นมากกว่าหรือเท่ากับเป้า", [])}</DialogDescription>
          </DialogHeader>
          {draft && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <div className="space-y-1.5">
                <Label htmlFor="goal-title">{tr("ชื่อเป้าหมาย", [])}</Label>
                <Input id="goal-title" value={draft.title} maxLength={120} required onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={tr("เช่น เดือนนี้ทำให้ได้ 80%")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{tr("รอบเวลา", [])}</Label>
                  <Select value={draft.period} onValueChange={(v) => setDraft({ ...draft, period: v as GoalPeriod })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(PERIOD_LABELS) as GoalPeriod[]).map((p) => <SelectItem key={p} value={p}>{tr(PERIOD_LABELS[p])}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="goal-target">{tr("เป้าคะแนน (%)", [])}</Label>
                  <Input id="goal-target" type="number" min={1} max={100} value={draft.target_percent} onChange={(e) => setDraft({ ...draft, target_percent: Math.min(100, Math.max(1, Number(e.target.value) || 1)) })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{tr("ใช้กับ", [])}</Label>
                <Select value={draft.habit_id ?? "all"} onValueChange={(v) => setDraft({ ...draft, habit_id: v === "all" ? null : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tr("คะแนนรวมทุกกิจวัตร", [])}</SelectItem>
                    {data.habits.filter((h) => !h.archived).map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>{tr("ยกเลิก", [])}</Button>
                <Button type="submit" disabled={save.isPending || !draft.title.trim()}>{tr("บันทึก", [])}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("ลบเป้าหมาย “{0}”?", [toDelete?.title])}</AlertDialogTitle>
            <AlertDialogDescription>{tr("ประวัติความสำเร็จของเป้าหมายนี้จะถูกลบด้วย", [])}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("ยกเลิก", [])}</AlertDialogCancel>
            <AlertDialogAction onClick={() => toDelete && del.mutate(toDelete.id)}>{tr("ลบ", [])}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
