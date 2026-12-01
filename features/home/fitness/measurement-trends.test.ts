import { parseDate } from "@internationalized/date";
import { describe, expect, it } from "vitest";
import { getProgress, getStrengthRecords, readJournal } from "./journal-data";
import { getBodyTrend, rangeStart } from "./measurement-trends";

const today = parseDate("2026-12-01");
const read = (measurements: unknown[]) => readJournal(JSON.stringify({ weeks: {}, measurements }));

describe("body measurement trends", () => {
  it("uses one reading per date and metric while retaining valid sibling fields", () => {
    const { measurements } = read([
      { date: "2026-11-30", weight: 73.8, bodyFat: 101, waist: 82 },
      { date: "2026-10-15", weight: 74.3, bodyFat: 23 },
      { date: "2026-11-30", bodyFat: 22.4, skeletalMuscle: 32.6 },
      { date: "2026-11-30", waist: 81.9 },
      { date: "2026-11-29", weight: 74, waist: "invalid" },
    ]);
    expect(measurements.map(({ date }) => date)).toEqual([
      "2026-10-15",
      "2026-11-29",
      "2026-11-30",
    ]);
    expect(measurements.at(-1)).toMatchObject({
      weight: 73.8,
      bodyFat: 22.4,
      skeletalMuscle: 32.6,
      waist: 81.9,
    });
    expect(getBodyTrend(measurements, "bodyFat", today, "30").points).toEqual([
      expect.objectContaining({ date: "2026-11-30", value: 22.4, change: -0.6 }),
    ]);
    expect(getBodyTrend(measurements, "skeletalMuscle", today, "all").latest?.change).toBeNull();
  });

  it("filters by actual inclusive calendar dates and retains all recorded history in All", () => {
    const dates = [
      "2025-11-30",
      "2026-05-31",
      "2026-06-01",
      "2026-09-03",
      "2026-11-02",
      "2026-12-01",
    ];
    const { measurements } = read(dates.map((date, i) => ({ date, weight: 80 - i })));
    expect(rangeStart(today, "30")).toBe("2026-11-02");
    expect(rangeStart(today, "90")).toBe("2026-09-03");
    expect(rangeStart(today, "6m")).toBe("2026-06-01");
    expect(rangeStart(today, "1y")).toBe("2025-12-01");
    for (const [range, count] of [
      ["30", 2],
      ["90", 3],
      ["6m", 4],
      ["1y", 5],
      ["all", 6],
    ] as const) {
      const { points } = getBodyTrend(measurements, "weight", today, range);
      expect(points.map(({ date }) => date)).toEqual(dates.slice(-count));
    }
  });

  it("shows empty history and excludes future dated readings", () => {
    expect(getBodyTrend([], "weight", today, "all")).toEqual({ points: [], latest: undefined });
    const { measurements } = read([
      { date: "2026-11-30", weight: 73 },
      { date: "2026-12-02", weight: 1 },
    ]);
    expect(getBodyTrend(measurements, "weight", today, "all").latest?.value).toBe(73);
  });
});

describe("training journal compatibility", () => {
  it("loads legacy plans, counts skipped as planned, and sums logged time only", () => {
    const key = "2026-11-30";
    const journal = readJournal(
      JSON.stringify({
        weeks: {
          [key]: [
            { state: "complete", title: "Upper" },
            { state: "inProgress", title: "Cardio", durationMinutes: 30 },
            { state: "skipped", title: "Lower" },
            { state: "rest", title: "", durationMinutes: 20 },
            { state: "planned", title: "Full" },
          ],
        },
        measurements: [{ date: key, benchPress: 40 }],
      })
    );
    expect(getProgress(journal.weeks[key])).toEqual({
      complete: 1,
      planned: 4,
      rate: 0.25,
      duration: 30,
    });
    expect(journal.measurements[0].benchPress).toBe(40);
    expect(journal.strengthRecords).toEqual([]);
  });

  it("returns validated strength records ordered by date for the selected exercise", () => {
    const record = {
      id: "a",
      exercise: "benchPress",
      date: "2026-11-30",
      weight: 45,
      reps: 8,
      sets: 3,
    };
    const earlier = { ...record, id: "b", date: "2026-11-20" };
    const journal = readJournal(
      JSON.stringify({
        weeks: {},
        measurements: [],
        strengthRecords: [
          record,
          earlier,
          { ...record, id: "invalid", sets: 0 },
          { ...record, id: "c", exercise: "squat" },
        ],
      })
    );
    expect(getStrengthRecords(journal, "benchPress")).toEqual([earlier, record]);
  });
});
