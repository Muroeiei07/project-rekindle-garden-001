import { describe, expect, it } from "vitest";

import { currentPeriod, isGoalMet, previousPeriod } from "./goal-periods";

describe("goal periods", () => {
  it("weekly period starts on Monday by default", () => {
    // 2026-11-14 is a Saturday
    expect(currentPeriod("weekly", "2026-11-14")).toEqual({ from: "2026-11-09", to: "2026-11-15" });
  });

  it("weekly period can start on Sunday", () => {
    expect(currentPeriod("weekly", "2026-11-14", 0)).toEqual({ from: "2026-11-08", to: "2026-11-14" });
  });

  it("previous monthly period wraps across the year", () => {
    expect(previousPeriod("monthly", "2026-01-10")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("previous yearly period is the whole prior year", () => {
    expect(previousPeriod("yearly", "2026-11-14")).toEqual({ from: "2025-01-01", to: "2025-12-31" });
  });

  it("goal is met only when the average reaches the target", () => {
    expect(isGoalMet(80, 80)).toBe(true);
    expect(isGoalMet(79.9, 80)).toBe(false);
    expect(isGoalMet(null, 1)).toBe(false);
  });
});
