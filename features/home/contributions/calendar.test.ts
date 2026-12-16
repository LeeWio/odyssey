import { describe, expect, it } from "vitest";
import { visibleDays, summarize } from "./calendar";

describe("contribution calendar", () => {
  it("retains GitHub dates, counts and levels across partial weeks and time zones", () => {
    const calendar = Array.from({ length: 368 }, (_, i) => ({
      date: new Date(Date.UTC(2025, 11, 14 + i)).toISOString().slice(0, 10),
      count: i === 367 ? 9 : 0,
      level: i === 367 ? 3 : 0,
    }));
    const full = visibleDays(calendar, false);
    const mobile = visibleDays(calendar, true);
    expect(full).toHaveLength(368);
    expect(mobile).toEqual(full.slice(-179));
    expect(mobile[0].date.getUTCDay()).toBe(0);
    expect(visibleDays(calendar, true, "2026-11")).toEqual(mobile);
    const older = visibleDays(calendar, true, "2026-02");
    expect(older[0].date.getUTCDay()).toBe(0);
    expect(older).toHaveLength(26 * 7);
    expect(older.filter((day) => day.date.toISOString().startsWith("2026-02"))).toHaveLength(28);
    expect(visibleDays(calendar, false, "2026-02")).toEqual(full);
    expect(mobile.at(-1)).toEqual({ date: new Date("2026-12-16T00:00:00Z"), count: 9, level: 3 });
  });

  it("does not highlight a peak or streak with no contributions", () => {
    const days = visibleDays([{ date: "2024-02-29", count: 0, level: 0 }], true);
    const stats = summarize(days);
    expect(stats.busiest.length).toBe(0);
    expect(stats.current.length).toBe(0);
    expect(stats.longest.length).toBe(0);
  });

  it("computes streaks and the busiest day from the visible days only", () => {
    const days = [0, 2, 5, 4, 0, 1, 2].map((count) => ({ count, date: new Date(0), level: 0 }));
    expect(summarize(days)).toEqual({
      total: 14,
      current: { start: 5, length: 2 },
      longest: { start: 1, length: 3 },
      busiest: { start: 2, length: 1 },
    });
    expect(summarize(days.slice(0, 5)).current.length).toBe(0);
  });
});
