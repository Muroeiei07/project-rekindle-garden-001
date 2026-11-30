import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScorePill, ScoreRing } from "@/components/app/score";
import { EmptyState } from "@/components/app/states";
import { HabitIcon, formatTarget, formatNumber } from "@/lib/habit-meta";
import { computeScore, dayStat, isScheduled } from "@/lib/scoring";
import { useDeleteLog, useNotes, useSaveLog, useSaveNote, type Habit, type HabitLog, type TrackerData } from "@/hooks/use-tracker-data";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";

export function DayEditor({ data, date, compact = false }: { data: TrackerData; date: string; compact?: boolean }) {
  useLanguage();
  const { habits, logs, ctx } = data;
  const dayLogs = useMemo(() => logs.filter((l) => l.log_date === date), [logs, date, getLanguage()]);
  const logByHabit = useMemo(() => new Map(dayLogs.map((l) => [l.habit_id, l])), [dayLogs, getLanguage()]);
  const stat = dayStat(ctx, date);

  const visible = habits.filter((h) => !h.archived || logByHabit.has(h.id));
  const scheduled = visible.filter((h) => isScheduled(h, date) || logByHabit.has(h.id));
  const others = visible.filter((h) => !scheduled.includes(h));

  if (habits.length === 0) {
    return (
      <EmptyState
        title={tr("ยังไม่มีกิจวัตร")}
        description={tr("สร้างกิจวัตรแรกของคุณเพื่อเริ่มบันทึก")}
        action={<Button asChild><Link to="/habits">{tr("จัดการกิจวัตร", [])}</Link></Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="surface-card flex flex-col items-center gap-4 p-5 sm:flex-row">
          <ScoreRing score={stat.score} />
          <div className="grid flex-1 grid-cols-3 gap-3 text-center sm:text-left">
            <Mini label={tr("สำเร็จตามเป้า")} value={`${stat.completed}/${stat.scheduled}`} />
            <Mini label={tr("บันทึกแล้ว")} value={tr("{0} รายการ", [stat.logged])} />
            <Mini label={tr("ครบทุกข้อ")} value={stat.perfect ? tr("ใช่") : tr("ยัง")} />
          </div>
        </div>
      )}
      {compact && (
        <div className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <span>{tr("คะแนนวันนี้", [])}</span>
          <span className="flex items-center gap-2">
            <span className="text-muted-foreground">{tr("{0}/{1} สำเร็จ", [stat.completed, stat.scheduled])}</span>
            <ScorePill score={stat.score} />
          </span>
        </div>
      )}
      <div className="space-y-2">
        {scheduled.map((h) => (
          <HabitRow key={h.id} habit={h} date={date} log={logByHabit.get(h.id)} />
        ))}
        {scheduled.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{tr("ไม่มีกิจวัตรที่กำหนดไว้สำหรับวันนี้", [])}</p>}
      </div>
      {others.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              {tr("กิจวัตรที่ไม่ได้กำหนดสำหรับวันนี้ ({0})", [others.length])}</Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-2">
            {others.map((h) => (
              <HabitRow key={h.id} habit={h} date={date} log={logByHabit.get(h.id)} muted />
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
      <DayNote date={date} />
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  useLanguage();
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-lg font-semibold">{value}</div>
    </div>
  );
}

function HabitRow({ habit, date, log, muted }: { habit: Habit; date: string; log?: HabitLog | undefined; muted?: boolean }) {
  useLanguage();
  const save = useSaveLog();
  const del = useDeleteLog();
  const recorded = !!log;
  const [draft, setDraft] = useState<string>(log ? String(Number(log.value)) : "");
  useEffect(() => setDraft(log ? String(Number(log.value)) : ""), [log?.value, log]);

  const commit = (raw: string) => {
    if (raw.trim() === "") {
      if (log) del.mutate({ habit_id: habit.id, log_date: date });
      return;
    }
    const v = Number(raw);
    if (!Number.isFinite(v) || v < 0) return;
    if (log && Number(log.value) === v) return;
    save.mutate({ habit_id: habit.id, log_date: date, value: v, note: log?.note ?? null });
  };

  const preview = draft.trim() === "" ? null : computeScore({ ...habit, target: Number(habit.target) }, Number(draft));
  const score = log ? Number(log.score) : null;
  const step = habit.tracking_type === "count" || habit.tracking_type === "duration" ? (habit.tracking_type === "duration" ? 5 : 1) : Number(habit.target) <= 5 ? 0.5 : 1;

  return (
    <div className={cn("surface-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center", muted && "opacity-80", save.isPending && "opacity-70")}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <HabitIcon icon={habit.icon} color={habit.color} />
        <div className="min-w-0">
          <div className="truncate font-medium">{habit.name}</div>
          <div className="text-xs text-muted-foreground">
            {tr("เป้าหมาย: {0} {1}", [formatTarget({ ...habit, target: Number(habit.target) }), habit.reminder_time ? tr(" · {0} น.", [habit.reminder_time.slice(0, 5)]) : ""])}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {habit.tracking_type === "checkbox" ? (
          <div className="flex gap-1.5" role="group" aria-label={tr("สถานะ {0}", [habit.name])}>
            <Button
              size="sm"
              variant={recorded && Number(log?.value) >= 1 ? "default" : "outline"}
              aria-pressed={recorded && Number(log?.value) >= 1}
              onClick={() =>
                recorded && Number(log?.value) >= 1
                  ? del.mutate({ habit_id: habit.id, log_date: date })
                  : save.mutate({ habit_id: habit.id, log_date: date, value: 1 })
              }
            >
              <Check /> {tr("ทำแล้ว", [])}</Button>
            <Button
              size="sm"
              variant={recorded && Number(log?.value) < 1 ? "secondary" : "outline"}
              aria-pressed={recorded && Number(log?.value) < 1}
              onClick={() =>
                recorded && Number(log?.value) < 1
                  ? del.mutate({ habit_id: habit.id, log_date: date })
                  : save.mutate({ habit_id: habit.id, log_date: date, value: 0 })
              }
            >
              <X /> {tr("ไม่ได้ทำ", [])}</Button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" className="size-8" aria-label={tr("ลด")} onClick={() => { const v = Math.max(0, (Number(draft) || 0) - step); setDraft(String(v)); commit(String(v)); }}>
              <Minus />
            </Button>
            <div className="relative">
              <Input
                inputMode="decimal"
                type="number"
                min={0}
                max={habit.tracking_type === "percentage" ? 100 : undefined}
                step="any"
                value={draft}
                placeholder="–"
                aria-label={tr("ค่าที่ทำได้ {0}", [habit.name])}
                className="h-8 w-24 pr-10 text-right"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={(e) => commit(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{tr(habit.unit ?? "")}</span>
            </div>
            <Button size="icon" variant="outline" className="size-8" aria-label={tr("เพิ่ม")} onClick={() => { const v = (Number(draft) || 0) + step; setDraft(String(v)); commit(String(v)); }}>
              <Plus />
            </Button>
            <Button size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => { setDraft(String(habit.target)); commit(String(habit.target)); }}>
              {tr("ตามเป้า", [])}</Button>
          </div>
        )}
        <div className="flex w-[4.5rem] items-center justify-end gap-1">
          <ScorePill score={score ?? (draft.trim() !== "" && !recorded ? preview : null)} />
        </div>
        {recorded && habit.tracking_type !== "checkbox" && (
          <Button size="icon" variant="ghost" className="size-8 text-muted-foreground" aria-label={tr("ล้างข้อมูลวันนี้")} onClick={() => { setDraft(""); del.mutate({ habit_id: habit.id, log_date: date }); }}>
            <X />
          </Button>
        )}
      </div>
      {!recorded && <span className="sr-only">{tr("ยังไม่ได้บันทึก", [])}</span>}
      {recorded && habit.tracking_type !== "checkbox" && <span className="sr-only">{tr("บันทึกแล้ว {0}", [formatNumber(Number(log?.value))])}</span>}
    </div>
  );
}

function DayNote({ date }: { date: string }) {
  useLanguage();
  const notes = useNotes();
  const save = useSaveNote();
  const existing = notes.data?.find((n) => n.note_date === date)?.note ?? "";
  const [text, setText] = useState(existing);
  useEffect(() => setText(existing), [existing, date]);
  return (
    <div className="surface-card p-3">
      <label htmlFor={`note-${date}`} className="mb-1.5 block text-sm font-medium">{tr("หมายเหตุประจำวัน", [])}</label>
      <Textarea
        id={`note-${date}`}
        value={text}
        placeholder={tr("วันนี้เป็นอย่างไรบ้าง…")}
        rows={2}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== existing && save.mutate({ note_date: date, note: text })}
      />
      <p className="mt-1 text-[11px] text-muted-foreground">{save.isPending ? tr("กำลังบันทึก…") : tr("บันทึกอัตโนมัติเมื่อคลิกออกจากช่อง")}</p>
    </div>
  );
}
