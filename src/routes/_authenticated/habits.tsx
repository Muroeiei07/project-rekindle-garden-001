import { translate as tr, useLanguage, getLanguage } from "@/i18n";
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
import { weekdayNames } from "@/lib/dates";
import type { Direction, TrackingType } from "@/lib/scoring";
import {
  COLOR_LABELS, defaultUnit, formatNumber, formatTarget, HABIT_COLORS, HABIT_ICONS, habitColorVar, HabitIcon, TRACKING_LABELS, TRACKING_SHORT,
} from "@/lib/habit-meta";
import { Checkbox } from "@/components/ui/checkbox";
import { WeekdayPicker } from "@/components/app/weekday-picker";
import { selectionState, toggleAll, toggleItem } from "@/lib/selection";
import { useBulkUpdateHabits } from "@/hooks/use-tracker-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/habits")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("จัดการกิจวัตร | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("เพิ่ม แก้ไข จัดลำดับ และเก็บถาวรกิจวัตร พร้อมจัดการหมวดหมู่และน้ำหนักคะแนน") },
      { property: "og:title", content: tr("จัดการกิจวัตร | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("เพิ่ม แก้ไข จัดลำดับ และเก็บถาวรกิจวัตร พร้อมจัดการหมวดหมู่และน้ำหนักคะแนน") },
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
  useLanguage();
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDays, setBulkDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);
  const [applyDays, setApplyDays] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("unchanged");
  const [bulkArchive, setBulkArchive] = useState("unchanged");
  const bulkUpdate = useBulkUpdateHabits();

  const logCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of data?.logs ?? []) m.set(l.habit_id, (m.get(l.habit_id) ?? 0) + 1);
    return m;
  }, [data?.logs, getLanguage()]);

  if (isLoading) return <PageLoading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;

  const active = data.habits.filter((h) => !h.archived);
  const archived = data.habits.filter((h) => h.archived);
  const availableIds = [...active, ...(showArchived ? archived : [])].map((h) => h.id);
  const selected = selectedIds.filter((id) => availableIds.includes(id));
  const submitBulk = async () => {
    if (!selected.length || (applyDays && !bulkDays.length)) return;
    const patch = {
      ...(applyDays ? { days_of_week: [...bulkDays].sort() } : {}),
      ...(bulkCategory !== "unchanged" ? { category_id: bulkCategory } : {}),
      ...(bulkArchive !== "unchanged" ? { archived: bulkArchive === "archive" } : {}),
    };
    if (!Object.keys(patch).length) return;
    try {
      await bulkUpdate.mutateAsync({ ids: selected, patch });
      setBulkOpen(false); setSelectedIds([]);
    } catch { /* mutation reports errors and preserves the selection for retry */ }
  };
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
    const current = next[idx], adjacent = next[j];
    if (!current || !adjacent) return;
    [next[idx], next[j]] = [adjacent, current];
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
        <Checkbox aria-label={tr("เลือก {0}", [h.name])} checked={selected.includes(h.id)} onCheckedChange={() => setSelectedIds(toggleItem(selected, h.id))} disabled={bulkUpdate.isPending} />
        <HabitIcon icon={h.icon} color={h.color} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{h.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {tr("{0} · {1} · {2} · น้ำหนัก {3} {4} {5}", [cat?.name ?? "–", tr(TRACKING_SHORT[h.tracking_type]), formatTarget(h), formatNumber(Number(h.weight)), h.days_of_week.length < 7 && ` · ${WEEK_ORDER.filter((d) => h.days_of_week.includes(d)).map((d) => weekdayNames(true)[d]).join(" ")}`, h.reminder_time && tr(" · เตือน {0}", [h.reminder_time.slice(0, 5)])])}</p>
        </div>
        {!h.archived && (
          <span className="hidden gap-0.5 sm:flex">
            <Button variant="ghost" size="icon" aria-label={tr("เลื่อนขึ้น")} disabled={idx === 0 || reorder.isPending} onClick={() => move(list, idx, -1)}><ArrowUp /></Button>
            <Button variant="ghost" size="icon" aria-label={tr("เลื่อนลง")} disabled={idx === list.length - 1 || reorder.isPending} onClick={() => move(list, idx, 1)}><ArrowDown /></Button>
          </span>
        )}
        <Button variant="ghost" size="icon" aria-label={tr("แก้ไข")} onClick={() => setDraft(editHabit(h))}><Pencil /></Button>
        <Button variant="ghost" size="icon" aria-label={h.archived ? tr("นำกลับมาใช้") : tr("เก็บถาวร")} onClick={() => setArchived(h, !h.archived)}>
          {h.archived ? <ArchiveRestore /> : <Archive />}
        </Button>
        <Button variant="ghost" size="icon" aria-label={tr("ลบ")} onClick={() => setToDelete(h)}><Trash2 /></Button>
      </li>
    );
  };

  return (
    <div>
      <PageHeader
        title={tr("จัดการกิจวัตร")}
        description={tr("{0} กิจวัตรที่ใช้งาน{1}", [active.length, archived.length ? tr(" · เก็บถาวร {0}", [archived.length]) : ""])}
        actions={<Button onClick={() => setDraft(newHabit())} disabled={data.categories.length === 0}><Plus /> {tr("เพิ่มกิจวัตร", [])}</Button>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Section className="lg:col-span-2" title={tr("กิจวัตรที่ใช้งาน")} description={tr("เรียงลำดับตามที่แสดงในหน้าบันทึกประจำวัน")}>
          {availableIds.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2"><Checkbox id="select-all-routines" checked={selectionState(availableIds, selected)} onCheckedChange={() => setSelectedIds(toggleAll(availableIds, selected))} disabled={bulkUpdate.isPending} /><Label htmlFor="select-all-routines">{tr("เลือกทุกกิจวัตร", [])}</Label></div>
            <span className="text-xs text-muted-foreground">{tr("เลือกแล้ว {0}/{1}", [selected.length, availableIds.length])}</span>
            <Button size="sm" variant="outline" disabled={!selected.length || bulkUpdate.isPending} onClick={() => { setApplyDays(false); setBulkCategory("unchanged"); setBulkArchive("unchanged"); setBulkOpen(true); }}><Pencil /> {tr("แก้ไขที่เลือก", [])}</Button>
          </div>}
          {active.length === 0 ? (
            <EmptyState title={tr("ยังไม่มีกิจวัตร")} description={tr("เพิ่มกิจวัตรแรกเพื่อเริ่มบันทึก")} action={<Button onClick={() => setDraft(newHabit())} disabled={data.categories.length === 0}><Plus /> {tr("เพิ่มกิจวัตร", [])}</Button>} />
          ) : (
            <ul className="space-y-2">{active.map((h, i) => renderRow(h, i, active))}</ul>
          )}
          {archived.length > 0 && (
            <div className="mt-5">
              <Button variant="ghost" size="sm" onClick={() => setShowArchived((v) => !v)}>
                <Archive /> {tr("{0}กิจวัตรที่เก็บถาวร ({1})", [showArchived ? tr("ซ่อน") : tr("แสดง"), archived.length])}</Button>
              {showArchived && <ul className="mt-2 space-y-2 opacity-75">{archived.map((h, i) => renderRow(h, i, archived))}</ul>}
            </div>
          )}
        </Section>

        <Section
          title={tr("หมวดหมู่และน้ำหนัก")}
          description={tr("น้ำหนักรวม {0} · ใช้ถ่วงคะแนนรายวัน", [formatNumber(totalCatWeight)])}
          actions={<Button size="sm" variant="outline" onClick={() => setCatDraft({ name: "", color: "green", weight: 25 })}><Plus /> {tr("หมวด", [])}</Button>}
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
                    <Badge variant="secondary">{tr("{0} กิจวัตร", [count])}</Badge>
                    <Button variant="ghost" size="icon" aria-label={tr("แก้ไขหมวด")} onClick={() => setCatDraft({ id: c.id, name: c.name, color: c.color, weight: Number(c.weight) })}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label={tr("ลบหมวด")} disabled={count > 0} title={count > 0 ? tr("ย้ายกิจวัตรออกก่อน") : undefined} onClick={() => delCat.mutate(c.id)}><Trash2 /></Button>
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

      <Dialog open={bulkOpen} onOpenChange={(open) => { if (!bulkUpdate.isPending) setBulkOpen(open); }}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader><DialogTitle>{tr("แก้ไขกิจวัตรที่เลือก", [])}</DialogTitle><DialogDescription>{tr("เลือกแล้ว {0} กิจวัตร", [selected.length])}</DialogDescription></DialogHeader>
          <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void submitBulk(); }}>
            <div className="space-y-3"><div className="flex items-center gap-2"><Checkbox id="apply-bulk-days" checked={applyDays} onCheckedChange={(checked) => setApplyDays(checked === true)} /><Label htmlFor="apply-bulk-days">{tr("เปลี่ยนวันที่ต้องทำ", [])}</Label></div>
              {applyDays && <><WeekdayPicker id="bulk-days" value={bulkDays} onChange={setBulkDays} />{bulkDays.length === 0 && <p className="text-xs text-destructive">{tr("เลือกอย่างน้อย 1 วัน", [])}</p>}</>}
            </div>
            <div className="space-y-1.5"><Label>{tr("หมวดหมู่", [])}</Label><Select value={bulkCategory} onValueChange={setBulkCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unchanged">{tr("ไม่เปลี่ยนแปลง", [])}</SelectItem>{data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label>{tr("สถานะกิจวัตร", [])}</Label><Select value={bulkArchive} onValueChange={setBulkArchive}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unchanged">{tr("ไม่เปลี่ยนแปลง", [])}</SelectItem><SelectItem value="archive">{tr("เก็บถาวร", [])}</SelectItem><SelectItem value="restore">{tr("นำกลับมาใช้", [])}</SelectItem></SelectContent></Select></div>
            <DialogFooter><Button type="button" variant="ghost" disabled={bulkUpdate.isPending} onClick={() => setBulkOpen(false)}>{tr("ยกเลิก", [])}</Button><Button type="submit" disabled={bulkUpdate.isPending || !selected.length || (applyDays && !bulkDays.length) || (!applyDays && bulkCategory === "unchanged" && bulkArchive === "unchanged")}>{bulkUpdate.isPending ? tr("กำลังบันทึก…") : tr("บันทึกที่เลือก")}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? tr("แก้ไขกิจวัตร") : tr("เพิ่มกิจวัตร")}</DialogTitle>
            <DialogDescription>{tr("คะแนนของแต่ละวันคำนวณจากค่าที่บันทึกเทียบกับเป้าหมาย", [])}</DialogDescription>
          </DialogHeader>
          {draft && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitHabit(); }}>
              <div className="space-y-1.5">
                <Label htmlFor="h-name">{tr("ชื่อกิจวัตร", [])}</Label>
                <Input id="h-name" required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={tr("เช่น เดินเร็ว")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{tr("หมวดหมู่", [])}</Label>
                  <Select value={draft.category_id} onValueChange={(v) => setDraft({ ...draft, category_id: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{data.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{tr("รูปแบบการบันทึก", [])}</Label>
                  <Select
                    value={draft.tracking_type}
                    onValueChange={(v) => {
                      const t = v as TrackingType;
                      setDraft({ ...draft, tracking_type: t, unit: defaultUnit(t) ?? draft.unit, target: t === "percentage" ? 100 : t === "checkbox" ? 1 : draft.target });
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(TRACKING_LABELS) as TrackingType[]).map((t) => <SelectItem key={t} value={t}>{tr(TRACKING_LABELS[t])}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              {draft.tracking_type !== "checkbox" && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>{tr("ทิศทาง", [])}</Label>
                    <Select value={draft.direction} onValueChange={(v) => setDraft({ ...draft, direction: v as Direction })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="at_least">{tr("อย่างน้อย", [])}</SelectItem>
                        <SelectItem value="at_most">{tr("ไม่เกิน", [])}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-target">{tr("เป้าหมาย", [])}</Label>
                    <Input id="h-target" type="number" min={0.1} step="any" required value={draft.target} onChange={(e) => setDraft({ ...draft, target: Math.max(0.1, Number(e.target.value) || 0.1) })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="h-unit">{tr("หน่วย", [])}</Label>
                    <Input id="h-unit" maxLength={20} value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder={tr("เช่น หน้า")} />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>{tr("วันที่ต้องทำ", [])}</Label>
                <WeekdayPicker id="habit-days" value={draft.days_of_week} onChange={(days_of_week) => setDraft({ ...draft, days_of_week })} />
                {draft.days_of_week.length === 0 && <p className="text-xs text-destructive">{tr("เลือกอย่างน้อย 1 วัน", [])}</p>}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="h-weight">{tr("น้ำหนัก", [])}</Label>
                  <Input id="h-weight" type="number" min={0.1} step="any" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: Math.max(0.1, Number(e.target.value) || 1) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-reminder">{tr("เวลาเตือน", [])}</Label>
                  <Input id="h-reminder" type="time" value={draft.reminder_time} onChange={(e) => setDraft({ ...draft, reminder_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="h-start">{tr("เริ่มนับ", [])}</Label>
                  <Input id="h-start" type="date" max={data.today} value={draft.start_date} onChange={(e) => e.target.value && setDraft({ ...draft, start_date: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{tr("ไอคอน", [])}</Label>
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
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>{tr("ยกเลิก", [])}</Button>
                <Button type="submit" disabled={saveHabit.isPending || !draft.name.trim() || draft.days_of_week.length === 0}>{tr("บันทึก", [])}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!catDraft} onOpenChange={(o) => !o && setCatDraft(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{catDraft?.id ? tr("แก้ไขหมวดหมู่") : tr("เพิ่มหมวดหมู่")}</DialogTitle>
            <DialogDescription>{tr("น้ำหนักกำหนดว่าหมวดนี้มีผลต่อคะแนนรายวันมากแค่ไหน", [])}</DialogDescription>
          </DialogHeader>
          {catDraft && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitCat(); }}>
              <div className="space-y-1.5">
                <Label htmlFor="c-name">{tr("ชื่อหมวด", [])}</Label>
                <Input id="c-name" required maxLength={40} value={catDraft.name} onChange={(e) => setCatDraft({ ...catDraft, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-weight">{tr("น้ำหนัก", [])}</Label>
                <Input id="c-weight" type="number" min={0} step="any" value={catDraft.weight} onChange={(e) => setCatDraft({ ...catDraft, weight: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
              <ColorPicker value={catDraft.color} onChange={(color) => setCatDraft({ ...catDraft, color })} />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setCatDraft(null)}>{tr("ยกเลิก", [])}</Button>
                <Button type="submit" disabled={saveCat.isPending || !catDraft.name.trim()}>{tr("บันทึก", [])}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("ลบ “{0}” ถาวร?", [toDelete?.name])}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("ประวัติการบันทึก {0} วันจะถูกลบด้วยและกู้คืนไม่ได้ หากต้องการเก็บสถิติไว้ ให้เลือก “เก็บถาวร” แทน", [toDelete ? logCounts.get(toDelete.id) ?? 0 : 0])}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("ยกเลิก", [])}</AlertDialogCancel>
            {toDelete && !toDelete.archived && <Button variant="outline" onClick={() => { setArchived(toDelete, true); setToDelete(null); }}>{tr("เก็บถาวร", [])}</Button>}
            <AlertDialogAction onClick={() => toDelete && delHabit.mutate(toDelete.id)}>{tr("ลบถาวร", [])}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  useLanguage();
  return (
    <div className="space-y-1.5">
      <Label>{tr("สี", [])}</Label>
      <div className="flex flex-wrap gap-2">
        {HABIT_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={tr(COLOR_LABELS[c])}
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
