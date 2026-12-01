import { parseDate, type CalendarDate } from "@internationalized/date";
import { metricMeasurements, type BodyMetric, type Measurement } from "./journal-data";

export const bodyMetricColors = {
  weight: "var(--color-accent)",
  bodyFat: "var(--color-success)",
  skeletalMuscle: "var(--color-danger)",
  waist: "var(--color-warning)",
} satisfies Record<BodyMetric, string>;

export const trendRanges = ["30", "90", "6m", "1y", "all"] as const;
export type TrendRange = (typeof trendRanges)[number];
export function rangeStart(today: CalendarDate, range: TrendRange) {
  if (range === "all") return null;
  if (range === "6m") return today.subtract({ months: 6 }).toString();
  if (range === "1y") return today.subtract({ years: 1 }).toString();
  return today.subtract({ days: Number(range) - 1 }).toString();
}

export function getBodyTrend(
  measurements: Measurement[],
  metric: BodyMetric,
  today: CalendarDate,
  range: TrendRange
) {
  const cutoff = rangeStart(today, range);
  const endDate = today.toString();
  const valid = metricMeasurements(measurements, metric)
    .filter(({ date }) => date <= endDate)
    .map((point) => ({ ...point, time: parseDate(point.date).toDate("UTC").getTime() }));
  return {
    latest: valid.at(-1),
    points: cutoff ? valid.filter(({ date }) => date >= cutoff) : valid,
  };
}
