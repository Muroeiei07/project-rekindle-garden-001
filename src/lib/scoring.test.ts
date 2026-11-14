import { describe, expect, it } from "vitest";
import { computeScore, computeStreaks, dailyScore, averageScore, makeContext, dayStat, scoreLevel, type HabitLite } from "./scoring";
import { daysInMonth, monthRange, addDays, todayInTz } from "./dates";

const habit = (over: Partial<HabitLite>): HabitLite => ({
  id: "h1", category_id: "c1", name: "x", tracking_type: "number", target: 20, direction: "at_least",
  weight: 1, days_of_week: [0, 1, 2, 3, 4, 5, 6], archived: false, start_date: "2020-01-01", ...over,
});

describe("habit score", () => {
  it("meeting the goal scores 100", () => expect(computeScore(habit({}), 20)).toBe(100));
  it("half the goal scores 50", () => expect(computeScore(habit({}), 10)).toBe(50));
  it("not doing it scores 0", () => expect(computeScore(habit({}), 0)).toBe(0));
  it("over the goal is capped at 100", () => expect(computeScore(habit({}), 40)).toBe(100));
  it("checkbox done is 100, not done is 0", () => {
    expect(computeScore(habit({ tracking_type: "checkbox", target: 1 }), 1)).toBe(100);
    expect(computeScore(habit({ tracking_type: "checkbox", target: 1 }), 0)).toBe(0);
  });
  it("limit habits score 100 under the limit and drop above it", () => {
    const h = habit({ direction: "at_most", target: 120 });
    expect(computeScore(h, 90)).toBe(100);
    expect(computeScore(h, 240)).toBe(50);
  });
});

describe("daily score", () => {
  const cats = new Map([
    ["health", { id: "health", name: "สุขภาพ", weight: 30 }],
    ["learn", { id: "learn", name: "เรียนรู้", weight: 25 }],
  ]);
  const habits = new Map([
    ["a", habit({ id: "a", category_id: "health" })],
    ["b", habit({ id: "b", category_id: "learn" })],
  ]);
  it("weights categories by their importance", () => {
    const s = dailyScore(
      [
        { habit_id: "a", log_date: "2026-01-01", value: 20, score: 100 },
        { habit_id: "b", log_date: "2026-01-01", value: 0, score: 0 },
      ],
      habits,
      cats,
    );
    expect(s).toBeCloseTo((100 * 30) / 55, 1);
  });
  it("unrecorded habits are left out of the score", () => {
    expect(dailyScore([{ habit_id: "a", log_date: "2026-01-01", value: 20, score: 100 }], habits, cats)).toBe(100);
  });
  it("a day with no records has no score", () => expect(dailyScore([], habits, cats)).toBeNull());
});

describe("averages exclude unrecorded days", () => {
  it("averages only days that have a score", () => {
    expect(
      averageScore([
        { date: "a", score: 80, logged: 1, scheduled: 1, completed: 0, perfect: false },
        { date: "b", score: null, logged: 0, scheduled: 1, completed: 0, perfect: false },
        { date: "c", score: 40, logged: 1, scheduled: 1, completed: 0, perfect: false },
      ]),
    ).toBe(60);
  });
});

describe("perfect day", () => {
  it("requires every scheduled habit to reach 100", () => {
    const h1 = habit({ id: "a" });
    const h2 = habit({ id: "b" });
    const ctx = makeContext([h1, h2], [{ id: "c1", name: "c", weight: 1 }], [
      { habit_id: "a", log_date: "2026-03-01", value: 20, score: 100 },
    ]);
    expect(dayStat(ctx, "2026-03-01").perfect).toBe(false);
  });
});

describe("streaks", () => {
  it("unrecorded days neither break nor extend a streak", () => {
    const r = computeStreaks(
      [
        { date: "2026-01-01", score: 80 },
        { date: "2026-01-02", score: null },
        { date: "2026-01-03", score: 90 },
      ],
      70,
      "2026-01-03",
    );
    expect(r.current).toBe(2);
  });
  it("a recorded day below the threshold breaks the streak", () => {
    const r = computeStreaks(
      [
        { date: "2026-01-01", score: 80 },
        { date: "2026-01-02", score: 30 },
        { date: "2026-01-03", score: 90 },
      ],
      70,
      "2026-01-03",
    );
    expect(r).toEqual({ current: 1, longest: 1 });
  });
});

describe("calendar", () => {
  it("handles leap years", () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(monthRange(2024, 2).to).toBe("2024-02-29");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
  });
  it("resolves today in the chosen time zone", () => {
    const instant = new Date("2026-11-14T20:00:00Z");
    expect(todayInTz("Asia/Bangkok", instant)).toBe("2026-11-15");
    expect(todayInTz("America/New_York", instant)).toBe("2026-11-14");
  });
  it("colour bands follow the spec", () => {
    expect(scoreLevel(95)).toBe("excellent");
    expect(scoreLevel(75)).toBe("good");
    expect(scoreLevel(50)).toBe("mid");
    expect(scoreLevel(10)).toBe("low");
    expect(scoreLevel(null)).toBe("none");
  });
});
