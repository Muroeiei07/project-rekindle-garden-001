import { translate as tr, useLanguage, getLanguage } from "@/i18n";
/** Backup format shared by CSV/Excel export and import: one row per habit per day. */
export interface BackupRow {
  date: string;
  habit: string;
  category: string;
  value: number;
  unit: string;
  score: number;
  note: string;
}

export interface ImportResult {
  rows: { habit_id: string; log_date: string; value: number; note: string | null }[];
  skipped: { line: number; reason: string }[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeDate(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const y = v.getFullYear(), m = v.getMonth() + 1, d = v.getDate();
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const s = String(v ?? "").trim();
  return DATE_RE.test(s) ? s : null;
}

/**
 * Turns raw sheet rows into habit logs. Habits are matched by name (case-insensitive);
 * rows with an unknown habit, invalid date, future date or negative value are skipped.
 * When the same habit and day appear twice, the last row wins.
 */
export function parseImportRows(
  raw: Record<string, unknown>[],
  habits: { id: string; name: string }[],
  today: string,
): ImportResult {
  const byName = new Map(habits.map((h) => [h.name.trim().toLowerCase(), h.id]));
  const out = new Map<string, ImportResult["rows"][number]>();
  const skipped: ImportResult["skipped"] = [];
  raw.forEach((r, i) => {
    const line = i + 2;
    const skip = (reason: string) => {
      skipped.push({ line, reason });
    };
    const date = normalizeDate(r["date"]);
    const habitName = String(r["habit"] ?? "").trim();
    const value = Number(r["value"]);
    const habitId = byName.get(habitName.toLowerCase());
    if (!date) { skip(tr("วันที่ไม่ถูกต้อง (ใช้รูปแบบ YYYY-MM-DD)")); return; }
    if (date > today) { skip(tr("เป็นวันในอนาคต")); return; }
    if (!habitId) { skip(tr("ไม่พบกิจวัตร “{0}”", [habitName])); return; }
    if (!Number.isFinite(value) || value < 0) { skip(tr("ค่าที่บันทึกต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป")); return; }
    const note = String(r["note"] ?? "").trim();
    out.set(`${habitId}:${date}`, { habit_id: habitId, log_date: date, value, note: note || null });
  });
  return { rows: [...out.values()], skipped };
}
