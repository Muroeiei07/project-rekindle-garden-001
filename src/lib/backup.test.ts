import { describe, expect, it } from "vitest";

import { parseImportRows } from "./backup";

const habits = [{ id: "h1", name: "ดื่มน้ำ" }, { id: "h2", name: "Reading" }];

describe("backup import", () => {
  it("matches habits by name ignoring case and spaces", () => {
    const r = parseImportRows([{ date: "2026-11-01", habit: " reading ", value: 20 }], habits, "2026-11-14");
    expect(r.rows).toEqual([{ habit_id: "h2", log_date: "2026-11-01", value: 20, note: null }]);
  });

  it("skips unknown habits, future dates and negative values", () => {
    const r = parseImportRows(
      [
        { date: "2026-11-01", habit: "ไม่มี", value: 1 },
        { date: "2026-11-20", habit: "ดื่มน้ำ", value: 1 },
        { date: "2026-11-02", habit: "ดื่มน้ำ", value: -1 },
        { date: "1/11/2026", habit: "ดื่มน้ำ", value: 1 },
      ],
      habits,
      "2026-11-14",
    );
    expect(r.rows).toHaveLength(0);
    expect(r.skipped.map((s) => s.line)).toEqual([2, 3, 4, 5]);
  });

  it("keeps the last row when the same habit and day repeat", () => {
    const r = parseImportRows(
      [
        { date: "2026-11-01", habit: "ดื่มน้ำ", value: 1 },
        { date: "2026-11-01", habit: "ดื่มน้ำ", value: 2.5, note: "เพิ่ม" },
      ],
      habits,
      "2026-11-14",
    );
    expect(r.rows).toEqual([{ habit_id: "h1", log_date: "2026-11-01", value: 2.5, note: "เพิ่ม" }]);
  });
});
