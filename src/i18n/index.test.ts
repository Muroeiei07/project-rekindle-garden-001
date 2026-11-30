import { afterEach, describe, expect, it } from "vitest";
import { getLanguage, LANGUAGES, LANGUAGE_STORAGE_KEY, setLanguage, translateFor, validLanguage } from "./index";
import { beYear, formatThaiDate, weekdayNames } from "@/lib/dates";

afterEach(() => { setLanguage("th"); localStorage.clear(); });

describe("language selection", () => {
  it("supports exactly the six requested languages", () => {
    expect(LANGUAGES.map((item) => item.code)).toEqual(["th", "en", "zh-TW", "vi", "km", "ms"]);
    expect(validLanguage("fr")).toBe(false);
    expect(validLanguage(null)).toBe(false);
  });
  it.each(["th", "en", "zh-TW", "vi", "km", "ms"] as const)("persists %s and applies its document language", (locale) => {
    setLanguage(locale);
    expect(getLanguage()).toBe(locale);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(locale);
    expect(document.documentElement.lang).toBe(locale);
  });
  it("does not persist or modify interpolated user content", () => {
    expect(translateFor("en", "{0}: {1}", ["My own routine", 7])).toBe("My own routine: 7");
  });
  it("uses Buddhist years only for Thai", () => {
    setLanguage("th"); expect(beYear(2026)).toBe(2569);
    setLanguage("en"); expect(beYear(2026)).toBe(2026);
    expect(formatThaiDate("2026-11-30")).toContain("2026");
    expect(weekdayNames()).toHaveLength(7);
  });
});