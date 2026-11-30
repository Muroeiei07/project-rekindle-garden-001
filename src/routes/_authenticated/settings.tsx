import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, LogOut, Upload } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/app/page-header";
import { ErrorState, PageLoading } from "@/components/app/states";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { supabase } from "@/integrations/supabase/client";
import { useImportLogs, useNotes, useTrackerData, useUpdateProfile } from "@/hooks/use-tracker-data";
import { todayInTz } from "@/lib/dates";
import { parseImportRows, type BackupRow } from "@/lib/backup";
import { formatNumber } from "@/lib/habit-meta";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: tr("ตั้งค่า | MY LIFE TRACKER PRO") },
      { name: "description", content: tr("ตั้งค่าโปรไฟล์ เขตเวลา เกณฑ์ Streak สำรองและนำเข้าข้อมูลกิจวัตร") },
      { property: "og:title", content: tr("ตั้งค่า | MY LIFE TRACKER PRO") },
      { property: "og:description", content: tr("ตั้งค่าโปรไฟล์ เขตเวลา เกณฑ์ Streak สำรองและนำเข้าข้อมูลกิจวัตร") },
    ],
  }),
  component: SettingsPage,
});

const FALLBACK_ZONES = [
  "Asia/Bangkok", "Asia/Taipei", "Asia/Singapore", "Asia/Tokyo", "Asia/Seoul", "Asia/Hong_Kong", "Asia/Ho_Chi_Minh",
  "Asia/Jakarta", "Asia/Kolkata", "Asia/Dubai", "Europe/London", "Europe/Berlin", "America/New_York",
  "America/Los_Angeles", "Australia/Sydney", "UTC",
];

function timeZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone");
    if (list && list.length) return list;
  } catch {
    /* fall back */
  }
  return FALLBACK_ZONES;
}

function SettingsPage() {
  useLanguage();
  const { data, isLoading, error, refetch } = useTrackerData();
  const notes = useNotes();
  const update = useUpdateProfile();
  const importLogs = useImportLogs();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = Route.useRouteContext();
  const fileRef = useRef<HTMLInputElement>(null);
  const [zones, setZones] = useState<string[]>(FALLBACK_ZONES);
  const [form, setForm] = useState<{ display_name: string; timezone: string; success_threshold: number; week_starts_on: 0 | 1 } | null>(null);
  const [importReport, setImportReport] = useState<string | null>(null);

  useEffect(() => setZones(timeZones()), []);
  useEffect(() => {
    if (data && !form) {
      setForm({
        display_name: data.profile.display_name ?? "",
        timezone: data.profile.timezone,
        success_threshold: Number(data.profile.success_threshold),
        week_starts_on: data.weekStartsOn,
      });
    }
  }, [data, form]);

  if (isLoading || (data && !form)) return <PageLoading />;
  if (error || !data || !form) return <ErrorState error={error} onRetry={refetch} />;

  const backupRows = (): BackupRow[] => {
    const habits = new Map(data.habits.map((h) => [h.id, h]));
    const cats = new Map(data.categories.map((c) => [c.id, c.name]));
    return [...data.logs]
      .sort((a, b) => (a.log_date < b.log_date ? -1 : a.log_date > b.log_date ? 1 : 0))
      .map((l) => {
        const h = habits.get(l.habit_id);
        return {
          date: l.log_date, habit: h?.name ?? "", category: h ? cats.get(h.category_id) ?? "" : "",
          value: Number(l.value), unit: h?.unit ?? "", score: Number(l.score), note: l.note ?? "",
        };
      });
  };

  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportFile = async (kind: "csv" | "xlsx") => {
    const XLSX = await import("xlsx");
    const stamp = data.today;
    const logsSheet = XLSX.utils.json_to_sheet(backupRows(), { header: ["date", "habit", "category", "value", "unit", "score", "note"] });
    if (kind === "csv") {
      const csv = "\uFEFF" + XLSX.utils.sheet_to_csv(logsSheet);
      download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `life-tracker-${stamp}.csv`);
      return;
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, logsSheet, "logs");
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.habits.map((h) => ({
        habit: h.name, category: data.categories.find((c) => c.id === h.category_id)?.name ?? "", tracking_type: h.tracking_type,
        target: Number(h.target), unit: h.unit ?? "", direction: h.direction, weight: Number(h.weight), archived: h.archived,
      }))),
      "habits",
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet((notes.data ?? []).map((n) => ({ date: n.note_date, note: n.note }))), "notes");
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    download(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `life-tracker-${stamp}.xlsx`);
  };

  const onImport = async (file: File) => {
    setImportReport(null);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const sheetName = wb.SheetNames.includes("logs") ? "logs" : wb.SheetNames[0];
      const sheet = sheetName ? wb.Sheets[sheetName] : undefined;
      if (!sheet) throw new Error(tr("ไม่พบข้อมูลในไฟล์"));
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const { rows, skipped } = parseImportRows(raw, data.habits, todayInTz(data.profile.timezone));
      const firstSkipped = skipped[0];
      if (rows.length === 0) {
        setImportReport(tr("ไม่มีแถวที่นำเข้าได้{0}", [firstSkipped ? tr(" · ข้าม {0} แถว (เช่น แถว {1}: {2})", [skipped.length, firstSkipped.line, firstSkipped.reason]) : ""]));
        return;
      }
      await importLogs.mutateAsync(rows);
      const msg = tr("นำเข้า {0} รายการ{1}", [formatNumber(rows.length, 0), firstSkipped ? tr(" · ข้าม {0} แถว (เช่น แถว {1}: {2})", [skipped.length, firstSkipped.line, firstSkipped.reason]) : ""]);
      setImportReport(msg);
      toast.success(tr("นำเข้าข้อมูลแล้ว"), { description: msg });
    } catch (e) {
      setImportReport(e instanceof Error ? e.message : tr("อ่านไฟล์ไม่สำเร็จ"));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr("ตั้งค่า")} description={user.email ?? undefined} />

      <Section title={tr("โปรไฟล์และการคำนวณ")}>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ display_name: form.display_name.trim() || null, timezone: form.timezone, success_threshold: form.success_threshold, week_starts_on: form.week_starts_on });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="s-name">{tr("ชื่อที่แสดง", [])}</Label>
              <Input id="s-name" maxLength={60} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{tr("เขตเวลา", [])}</Label>
              <Select value={form.timezone} onValueChange={(v) => setForm({ ...form, timezone: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {(zones.includes(form.timezone) ? zones : [form.timezone, ...zones]).map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{tr("ใช้กำหนดว่า “วันนี้” คือวันไหน", [])}</p>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{tr("เกณฑ์วันที่ทำได้ดี (นับ Streak)", [])}</Label>
              <span className="font-display text-lg font-semibold">{form.success_threshold}%</span>
            </div>
            <Slider min={1} max={100} step={1} value={[form.success_threshold]} onValueChange={([v]) => setForm({ ...form, success_threshold: v ?? form.success_threshold })} aria-label={tr("เกณฑ์ Streak")} />
            <p className="text-xs text-muted-foreground">{tr("วันที่คะแนนถึงเกณฑ์จะต่อ Streak วันที่ต่ำกว่าเกณฑ์จะตัด Streak วันที่ไม่ได้บันทึกจะไม่นับ", [])}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{tr("สัปดาห์เริ่มวัน", [])}</Label>
              <Select value={String(form.week_starts_on)} onValueChange={(v) => setForm({ ...form, week_starts_on: v === "0" ? 0 : 1 })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{tr("จันทร์", [])}</SelectItem>
                  <SelectItem value="0">{tr("อาทิตย์", [])}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{tr("ธีม", [])}</Label>
              <div className="flex h-9 items-center gap-2 text-sm text-muted-foreground"><ThemeToggle /> {tr("สลับโหมดสว่าง / มืด", [])}</div>
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={update.isPending}>{tr("บันทึกการตั้งค่า", [])}</Button>
          </div>
        </form>
      </Section>

      <Section className="mt-6" title={tr("สำรองและนำเข้าข้อมูล")} description={tr("มีบันทึกทั้งหมด {0} รายการ", [formatNumber(data.logs.length, 0)])}>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => exportFile("csv")}><Download /> {tr("ส่งออก CSV", [])}</Button>
          <Button variant="outline" onClick={() => exportFile("xlsx")}><FileSpreadsheet /> {tr("ส่งออก Excel", [])}</Button>
          <Button variant="outline" disabled={importLogs.isPending} onClick={() => fileRef.current?.click()}><Upload /> {importLogs.isPending ? tr("กำลังนำเข้า…") : tr("นำเข้าจากไฟล์")}</Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            aria-label={tr("เลือกไฟล์นำเข้า")}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); }}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr("ไฟล์นำเข้าใช้คอลัมน์ date (YYYY-MM-DD), habit (ชื่อกิจวัตรให้ตรงกับในแอป), value และ note (ไม่บังคับ) เหมือนไฟล์ที่ส่งออก วันเดียวกันของกิจวัตรเดิมจะถูกเขียนทับ", [])}</p>
        {importReport && <p role="status" className="mt-3 rounded-xl border bg-muted px-3 py-2 text-sm">{importReport}</p>}
      </Section>

      <Section className="mt-6" title={tr("บัญชี")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{tr("เข้าสู่ระบบด้วย Google · {0}", [user.email])}</p>
          <Button variant="outline" onClick={signOut}><LogOut /> {tr("ออกจากระบบ", [])}</Button>
        </div>
      </Section>
    </div>
  );
}
