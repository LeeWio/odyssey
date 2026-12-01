import { getDayOfWeek, getLocalTimeZone, today, type CalendarDate } from "@internationalized/date";
import { z } from "zod";

export const legacyStorageKey = "odyssey.training-journal.v1";
const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  sets: z.number().int().positive(),
  reps: z.number().int().positive(),
});
export const workoutStates = ["planned", "inProgress", "complete", "skipped", "rest"] as const;

export const workoutSchema = z.object({
  title: z.string().max(80),
  state: z.enum(workoutStates),
  durationMinutes: z.number().int().positive().max(1440).nullable().default(null).catch(null),
  note: z.string().max(280).default("").catch(""),
  exercises: z.array(exerciseSchema).optional(),
});
const optionalReading = (schema: z.ZodNumber) => schema.nullable().default(null).catch(null);

export const measurementSchema = z.object({
  date: z.iso.date(),
  bodyFat: optionalReading(z.number().positive().max(100)),
  weight: optionalReading(z.number().positive()),
  skeletalMuscle: optionalReading(z.number().positive()),
  waist: optionalReading(z.number().positive()),
  // Legacy snapshots contain load only, without the reps and sets of a strength record.
  benchPress: optionalReading(z.number().positive()),
  squat: optionalReading(z.number().positive()),
  deadlift: optionalReading(z.number().positive()),
  shoulderPress: optionalReading(z.number().positive()),
  note: z.string().max(280).default("").catch(""),
});

const strengthMetrics = ["benchPress", "squat", "deadlift", "shoulderPress"] as const;
export const strengthRecordSchema = z.object({
  id: z.string().min(1),
  exercise: z.enum(strengthMetrics),
  date: z.iso.date(),
  weight: z.number().positive(), // Kilograms
  reps: z.number().int().positive(),
  sets: z.number().int().positive(),
});

export type StrengthRecord = z.infer<typeof strengthRecordSchema>;

const journalSchema = z.object({
  weeks: z.record(z.iso.date(), z.array(workoutSchema).length(5)),
  measurements: z.array(z.unknown()),
  strengthRecords: z.array(z.unknown()).default([]).catch([]),
});

export type Journal = Omit<z.infer<typeof journalSchema>, "measurements" | "strengthRecords"> & {
  measurements: Measurement[];
  strengthRecords: StrengthRecord[];
};
export type Exercise = z.infer<typeof exerciseSchema>;
export type Workout = z.infer<typeof workoutSchema>;
export type Measurement = z.infer<typeof measurementSchema>;
export const bodyMetrics = ["weight", "bodyFat", "skeletalMuscle", "waist"] as const;
const allMetrics = [...bodyMetrics, ...strengthMetrics] as const;
export type BodyMetric = (typeof bodyMetrics)[number];
export type MeasurementInput = Pick<Measurement, BodyMetric | "date" | "note">;

export const metricUnits = {
  weight: "kg",
  bodyFat: "%",
  skeletalMuscle: "kg",
  waist: "cm",
} satisfies Record<BodyMetric, string>;

export function normalizeMeasurements(records: readonly unknown[]): Measurement[] {
  const byDate = new Map<string, Measurement>();
  for (const record of records) {
    const parsed = measurementSchema.safeParse(record);
    if (!parsed.success) continue;
    const { data } = parsed;
    const previous = byDate.get(data.date);
    if (previous) {
      // Merge fields from older entries when the same date was recorded more than once.
      for (const metric of allMetrics) data[metric] ??= previous[metric];
      data.note ||= previous.note;
    }
    byDate.set(data.date, data);
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function metricMeasurements(measurements: Measurement[], metric: BodyMetric) {
  let previous: number | null = null;
  return measurements.flatMap(({ date, [metric]: value }) => {
    if (value === null) return [];
    const change = previous === null ? null : Number((value - previous).toFixed(2));
    previous = value;
    return [{ date, value, change }];
  });
}

export function getStrengthRecords(
  journal: Journal,
  exercise: StrengthRecord["exercise"]
): StrengthRecord[] {
  return journal.strengthRecords
    .filter((record) => record.exercise === exercise)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const weekdays = ["mon", "tue", "wed", "thu", "fri"] as const;

export function currentWeek(date: CalendarDate) {
  return date.subtract({ days: getDayOfWeek(date, "en-GB") });
}

export function localDate() {
  return today(getLocalTimeZone()).toString();
}

export function getProgress(workouts: (Workout | null)[]) {
  const scheduled = workouts.filter((workout) => workout !== null);
  const planned = scheduled.filter(({ state }) => state !== "rest").length;
  const complete = scheduled.filter(({ state }) => state === "complete").length;
  return {
    complete,
    planned,
    rate: planned ? complete / planned : 0,
    duration: scheduled.reduce(
      (total, { durationMinutes, state }) =>
        total + (state === "rest" ? 0 : (durationMinutes ?? 0)),
      0
    ),
  };
}

export function readJournal(snapshot: string | null): Journal {
  if (snapshot) {
    try {
      const result = journalSchema.safeParse(JSON.parse(snapshot));
      if (result.success) {
        const strengthById = new Map<string, StrengthRecord>();
        for (const record of result.data.strengthRecords) {
          const parsed = strengthRecordSchema.safeParse(record);
          if (parsed.success) strengthById.set(parsed.data.id, parsed.data);
        }
        return {
          ...result.data,
          measurements: normalizeMeasurements(result.data.measurements),
          strengthRecords: Array.from(strengthById.values()),
        };
      }
    } catch {
      // An unreadable record falls back to an empty legacy snapshot.
    }
  }
  return { weeks: {}, measurements: [], strengthRecords: [] };
}
