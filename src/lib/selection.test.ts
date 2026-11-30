import { describe, expect, it } from "vitest";
import { selectionState, toggleAll, toggleItem } from "./selection";

describe("bulk selection", () => {
  const days = [1, 2, 3, 4, 5, 6, 0];
  it("selects all seven Monday–Sunday days", () => {
    expect(toggleAll(days, [])).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });
  it("deselects all seven selected days", () => {
    expect(toggleAll(days, days)).toEqual([]);
  });
  it("reflects indeterminate when one day is unchecked", () => {
    const selected = toggleItem(days, 3);
    expect(selected).toEqual([1, 2, 4, 5, 6, 0]);
    expect(selectionState(days, selected)).toBe("indeterminate");
  });
  it("selects every available routine and removes stale selection", () => {
    expect(toggleAll(["a", "b", "c"], ["a", "deleted"])).toEqual(["a", "b", "c"]);
  });
  it("deselects all routines on the next click", () => {
    expect(toggleAll(["a", "b"], ["a", "b"])).toEqual([]);
  });
  it("does not mark an empty routine list selected", () => {
    expect(selectionState([], [])).toBe(false);
  });
});