import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";

import { PageHeader, Section } from "@/components/app/page-header";
import { EmptyState, ErrorState, PageLoading } from "@/components/app/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useDeleteCategory, useDeleteHabit, useReorderHabits, useSaveCategory, useSaveHabit, useTrackerData,
  type Category, type Habit,
} from "@/hooks/use-tracker-data";
import { TH_WEEKDAYS_SHORT } from "@/lib/dates";
import type { Direction, TrackingType } from "@/lib/scoring";
import {
  COLOR_LABELS, defaultUnit, formatNumber, formatTarget, HABIT_COLORS, HABIT_ICONS, habitColorVar, HabitIcon, TRACKING_LABELS, TRACKING_SHORT,
} from "@/lib/habit-meta";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/habits")({
  head: () => ({
    meta: [
      { title: "จัดการกิจวัตร | MY LIFE TRACKER PRO" },
      { name: "description", content: "เพิ่ม แก้ไข จัดลำดับ และเก็บถาวรกิจวัตร พร้อมจัดการหมวดหมู่และน้ำหนักคะแนน" },
      { property: "og:title", content: "จัดการกิจวัตร | MY LIFE TRACKER PRO" },
      { property: "og:description", content: "เพิ่ม แก้ไข จัดลำดับ และเก็บถาวรกิจวัตร พร้อมจัดการหมวดหมู่และน้ำหนักคะแนน" },
    ],
  }),
  component: HabitsPage,
});

interface HabitDraft {
  id?: string;
  name: string;
  category_id: string;
  icon: string;
  color: string;
  tracking_type: TrackingType;
  target: number;
  unit: string;
  direction: Direction;
  weight: number;
  days_of_week: number[];
  reminder_time: string;
  start_date: string;
}

interface CategoryDraft {
  id?: string;
  name: string;
  color: string;
  weight: number;
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function HabitsPage() {
  const { data, isLoading, error, refetch } = useTrackerData();
  const saveHabit = useSaveHabit();
  const delHabit = useDeleteHabit();
  const reorder = useReorderHabits();
  const saveCat = useSaveCategory();
  const delCat = useDeleteCategory();
  const [draft, setDraft] = useState<HabitDraft | null>(null);
  const [catDraft, setCatDraft] = useState<CategoryDraft | null>(null);
  const [toDelete, setToDelete] = useState<Habit | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const logCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of data?.logs ?? []) m.set(l.habit_id, (m.get(l.habit_id) ?? 0) + 1);
    return m;
  }, [data?.logs]);

  if (isLoading) return <PageLoading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;

  const active = data.habits.filter((h) => !h.archived);
  const archived = data.habits.filter((h) => h.archived);
  const totalCatWeight = data.categories.reduce((a, c) => a + Number(c.weight), 0);

  const newHabit = (): HabitDraft => ({
    name: "", category_id: data.categories[0]?.id ?? "", icon: "circle-check", color: "green", tracking_type: "checkbox",
    target: 1, unit: "", direction: "at_least", weight: 1, days_of_week: [0, 1, 2, 3, 4, 5, 6], reminder_time: "", start_date: data.today,
  });
  const editHabit = (h: Habit): HabitDraft => ({
    id: h.id, name: h.name, category_id: h.category_id, icon: h.icon, color: h.color, tracking_type: h.tracking_type,
    target: Number(h.target), unit: h.unit ?? "", direction: h.direction, weight: Number(h.weight), days_of_week: h.days_of_week,
    reminder_time: h.reminder_time?.slice(0, 5) ?? "", start_date: h.start_date,
  });

  const submitHabit = () => {
    if (!draft || !draft.name.trim() || !draft.category_id || draft.days_of_week.length === 0) return;
    const checkbox = draft.tracking_type === "checkbox";
    const payload = {
      name: draft.name.trim(), category_id: draft.category_id, icon: draft.icon, color: draft.color, tracking_type: draft.tracking_type,
      target: checkbox ? 1 : draft.target, unit: checkbox ? null : draft.unit.trim() || null, direction: checkbox ? ("at_least" as const) : draft.direction,
      weight: draft.weight, days_of_week: [...draft.days_of_week].sort(), reminder_time: draft.reminder_time || null, start_date: draft.start_date,
    };
    const sort_order = draft.id ? undefined : Math.max(-1, ...data.habits.map((h) => h.sort_order)) + 1;
    saveHabit.mutate(draft.id ? { id: draft.id, ...payload } : { ...payload, sort_order: sort_order ?? 0 }, { onSuccess: () => setDraft(null) });
  };

  const move = (list: Habit[], idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[idx], next[j]] = [next[j]!, next[idx]!];
    reorder.mutate(next.map((h, i) => ({ id: h.id, sort_order: i })));
  };

  const setArchived = (h: Habit, archivedFlag: boolean) =>
    saveHabit.mutate({ id: h.id, name: h.name, category_id: h.category_id, archived: archivedFlag });

  const submitCat = () => {
    if (!catDraft || !catDraft.name.trim()) return;
    const payload = { name: catDraft.name.trim(), color: catDraft.color, weight: catDraft.weight };
    saveCat.mutate(catDraft.id ? { id: catDraft.id, ...payload } : { ...payload, sort_order: data.categories.length }, { onSuccess: () => setCatDraft(null) });
  };

  const renderRow = (h: Habit, idx: number, list: Habit[]) => {
    const cat = data.categories.find((c) => c.id === h.category_id);
    return (
      <li key={h.id} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5">
        <HabitIcon icon={h.icon} color={h.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{h.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {cat?.name ?? "–"} · {TRACKING_SHORT[h.tracking_type]} · {formatTarget(h)} · น้ำหนัก {formatNumber(Number(h.weight))}
            {h.days_of_week.length < 7 && ` · ${WEEK_ORDER.filter((d) => h.days_of_week.includes(d)).map((d) => TH_WEEKDAYS_SHORT[d]).join(" ")}`}
            {h.reminder_time && ` · เตือน ${h.reminder_time.slice(0, 5)}`}
          </p>
        </div>
        {!h.archived && (
          <span className="hidden gap-0.5 sm:flex">
            <Button variant="ghost" size="icon" aria-label="เลื่อนขึ้น" disabled={idx === 0 || reorder.isPending} onClick={() => move(list, idx, -1)}><ArrowUp /></Button>
            <Button variant="ghost" size="icon" aria-label="เลื่อนลง" disabled={idx === list.length - 1 || reorder.isPending} onClick={() => move(list, idx, 1)}><ArrowDown /></Button>
          </span>
        )}
        <Button variant="ghost" size="icon" aria-label="แก้ไข" onClick={() => setDraft(editHabit(h))}><Pencil /></Button>
        <Button variant="ghost" size="icon" aria-label={h.archived ? "นำกลับมาใช้" : "เก็บถาวร"} onClick={() => setArchived(h, !h.archived)}>
          {h.archived ? <ArchiveRestore /> : <Archive />}
        </Button>
        <Button variant="ghost" size="icon" aria-label="ลบ" onClick={() => setToDelete(h)}><Trash2 /></Button>
      </li>
    );
  };

  return (
    <div>
      <PageHeader
        title="จัดการกิจวัตร"
        description={`${active.length} กิจวัตรที่ใช้งาน${archived.length ? ` · เก็บถาวร ${archived.length}` : ""}`}
        actions={<Button onClick={() => setDraft(newHabit())} disabled={data.categories.length === 0}><Plus /> เพิ่มกิจวัตร</Button>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Section className="lg:col-span-2" title="กิจวัตรที่ใช้งาน" description="เรียงลำดับตามที่แสดงในหน้าบันทึกประจำวัน">
          {active.length === 0 ? (
            <EmptyState title="ยังไม่มีกิจวัตร" description="เพิ่มกิจวัตรแรกเพื่อเริ่มบันทึก" action={<Button onClick={() => setDraft(newHabit())} disabled={data.categories.length === 0}><Plus /> เพิ่มกิจวัตร</Button>} />
          ) : (
            <ul className="space-y-2">{active.map((h, i) => renderRow(h, i, active))}</ul>
          )}
          {archived.length > 0 && (
            <div className="mt-5">
              <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
                <Archive /> {showArchived ? "ซ่อน" : "แสดง"}กิจวัตรที่เก็บถาวร ({archived.length})
              </Button>
              {showArchived && <ul className="mt-2 space-y-2 opacity-75">{archived.map((h, i) => renderRow(h, i, archived))}</ul>}
            </div>
          )}
        </Section>

        <Section
          title="หมวดหมู่และน้ำหนัก"
          description={`น้ำหนักรวม ${formatNumber(totalCatWeight)} · ใช้ถ่วงคะแนนรายวัน`}
          actions={<Button size="sm" variant="outline" onClick={() => setCatDraft({ name: "", color: "green", weight: 25 })}><Plus /> หมวด</Button>}
        >
          <ul className="space-y-2">
            {data.categories.map((c: Category) => {
              const count = data.habits.filter((h) => h.category_id === c.id).length;
              const share = totalCatWeight > 0 ? (Number(c.weight) / totalCatWeight) * 100 : 0;
              return (
                <li key={c.id} className="rounded-xl border px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ backgroundColor: habitColorVar(c.color) }} />
                    <span className="flex-1 truncate text-sm font-medium">{c.name}</span>
                    <Badge variant="secondary">{count} กิจวัตร</Badge>
                    <Button variant="ghost" size="icon" aria-label="แก้ไขหมวด" onClick={() => setCatDraft({ id: c.id, name: c.name, color: c.color, weight: Number(c.weight) })}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="ลบหมวด" disabled={count > 0} title={count > 0 ? "ย้ายกิจวัตรออกก่อน" : undefined} onClick={() => delCat.mutate(c.id)}><Trash2 /></Button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: habitColorVar(c.color) }} />
                    </div>
                    {formatNumber(share, 0)}%
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "แก้ไขกิจวัตร" : "เพิ่มกิจวัตร"}</DialogTitle>
            <DialogDescription>คะแนนของแต่ละวันคำนวณจากค่าที่บันทึกเทียบกับเป้าหมาย</DialogDescription>
          </DialogHeader>
          {draft && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitHabit(); }}>
              <div className="space-y-1.5">
                <Label htmlFor="h-name">ชื่อกิจวัตร</Label>
                <Input id="h-name" required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="เช่น เดินเร็ว" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>หมวดหมู่</Label>
                  <Select value={draft.category_id} onValueChange={(v) => setDraft({ ...draft, category_id: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>รูปแบบการบันทึก</Label>
                  <Select
                    value={draft.tracking_type}
                    onValueChange={(v) => {
                      const t = v as TrackingType;
                      setDraft({ ...draft, tracking_type: t, unit: defaultUnit(t) ?? draft.unit, target: t === "percentage" ? 100 : t === "checkbox" ? 1 : draft.target });
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(TRACKING_LABELS) as TrackingType[]).map((t) => <SelectItem key={t} value={t}>{TRACKING_LABELS[t]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              {draft.tracking_type !== "checkbox" && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>ทิศทาง</Label>
                    <Select value={draft.direction} onValueChange={(v) => setDraft({ ...draft, direction: v as Direction })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="at_least">อย่างน้อย</SelectItem>
                        <SelectItem value="at_most">ไม่เกิน</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-target">เป้าหมาย</Label>
                    <Input id="h-target" type="number" min={0.1} step="any" required value={draft.target} onChange={(e) => setDraft({ ...draft, target: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-unit">หน่วย</Label>
                    <Input id="h-unit" maxLength={20} value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder="เช่น หน้า" />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>วันที่ต้องทำ</Label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_ORDER.map((d) => {
                    const on = draft.days_of_week.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setDraft({ ...draft, days_of_week: on ? draft.days_of_week.filter((x) => x !== d) : [...draft.days_of_week, d] })}
                        className={cn("size-9 rounded-full border text-sm font-medium transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
                      >
                        {TH_WEEKDAYS_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
                {draft.days_of_week.length === 0 && <p className="text-xs text-destructive">เลือกอย่างน้อย 1 วัน</p>}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="h-weight">น้ำหนัก</Label>
                  <Input id="h-weight" type="number" min={0.1} step="any" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: Math.max(0.1, Number(e.target.value) || 1) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-reminder">เวลาเตือน</Label>
                  <Input id="h-reminder" type="time" value={draft.reminder_time} onChange={(e) => setDraft({ ...draft, reminder_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-start">เริ่มนับ</Label>
                  <Input id="h-start" type="date" max={data.today} value={draft.start_date} onChange={(e) => e.target.value && setDraft({ ...draft, start_date: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>ไอคอน</Label>
                <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10">
                  {Object.keys(HABIT_ICONS).map((k) => (
                    <button key={k} type="button" aria-label={k} aria-pressed={draft.icon === k} onClick={() => setDraft({ ...draft, icon: k })} className={cn("rounded-xl p-0.5", draft.icon === k && "ring-2 ring-ring")}>
                      <HabitIcon icon={k} color={draft.color} className="size-8" />
                    </button>
                  ))}
                </div>
              </div>
              <ColorPicker value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>ยกเลิก</Button>
                <Button type="submit" disabled={saveHabit.isPending || !draft.name.trim() || draft.days_of_week.length === 0}>บันทึก</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!catDraft} onOpenChange={(o) => !o && setCatDraft(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{catDraft?.id ? "แก้ไขหมวดหมู่" : "เพิ่มหมวดหมู่"}</DialogTitle>
            <DialogDescription>น้ำหนักกำหนดว่าหมวดนี้มีผลต่อคะแนนรายวันมากแค่ไหน</DialogDescription>
          </DialogHeader>
          {catDraft && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitCat(); }}>
              <div className="space-y-1.5">
                <Label htmlFor="c-name">ชื่อหมวด</Label>
                <Input id="c-name" required maxLength={40} value={catDraft.name} onChange={(e) => setCatDraft({ ...catDraft, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-weight">น้ำหนัก</Label>
                <Input id="c-weight" type="number" min={0} step="any" value={catDraft.weight} onChange={(e) => setCatDraft({ ...catDraft, weight: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
              <ColorPicker value={catDraft.color} onChange={(color) => setCatDraft({ ...catDraft, color })} />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setCatDraft(null)}>ยกเลิก</Button>
                <Button type="submit" disabled={saveCat.isPending || !catDraft.name.trim()}>บันทึก</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ลบ “{toDelete?.name}” ถาวร?</AlertDialogTitle>
            <AlertDialogDescription>
              ประวัติการบันทึก {toDelete ? logCounts.get(toDelete.id) ?? 0 : 0} วันจะถูกลบด้วยและกู้คืนไม่ได้ หากต้องการเก็บสถิติไว้ ให้เลือก “เก็บถาวร” แทน
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            {toDelete && !toDelete.archived && <Button variant="outline" onClick={() => { setArchived(toDelete, true); setToDelete(null); }}>เก็บถาวร</Button>}
            <AlertDialogAction onClick={() => toDelete && delHabit.mutate(toDelete.id)}>ลบถาวร</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label>สี</Label>
      <div className="flex flex-wrap gap-2">
        {HABIT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={COLOR_LABELS[c]}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={cn("size-7 rounded-full ring-offset-2 ring-offset-background", value === c && "ring-2 ring-ring")}
            style={{ backgroundColor: habitColorVar(c) }}
          />
        ))}
      </div>
    </div>
  );
}
