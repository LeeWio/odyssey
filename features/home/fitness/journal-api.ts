import { apiResponseSchema, baseApi, transformApiError } from "@/lib/api";
import { getDayOfWeek, parseDate } from "@internationalized/date";
import { z } from "zod";
import {
  bodyMetrics,
  currentWeek,
  legacyStorageKey,
  measurementSchema,
  readJournal,
  workoutSchema,
  type MeasurementInput,
  type Workout,
} from "./journal-data";

const datedWorkoutSchema = workoutSchema.extend({ date: z.iso.date() });
type DatedWorkout = z.infer<typeof datedWorkoutSchema>;

const journalSchema = z.object({
  measurements: z.array(measurementSchema),
  workouts: z.array(datedWorkoutSchema),
});
type ServerJournal = z.infer<typeof journalSchema>;
export type JournalImport = { measurements: MeasurementInput[]; workouts: DatedWorkout[] };

const querySchema = apiResponseSchema(journalSchema).extend({ code: z.literal(200) });
const mutationSchema = apiResponseSchema(z.null()).extend({ code: z.literal(200) });

const journalApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPublicFitnessJournal: builder.query<ServerJournal, void>({
      query: () => "/api/v1/public/fitness-journal",
      rawResponseSchema: querySchema,
      transformResponse: (response: z.infer<typeof querySchema>) => response.data,
      providesTags: ["FitnessJournal"],
    }),
    getAdminFitnessJournal: builder.query<ServerJournal, void>({
      query: () => "/api/v1/admin/fitness-journal",
      rawResponseSchema: querySchema,
      transformResponse: (response: z.infer<typeof querySchema>) => response.data,
      providesTags: ["FitnessJournal"],
      keepUnusedDataFor: 0,
    }),
    addFitnessMeasurement: builder.mutation<null, MeasurementInput>({
      query: (body) => ({
        url: `/api/v1/admin/fitness-journal/measurements`,
        method: "POST",
        body,
      }),
      rawResponseSchema: mutationSchema,
      transformResponse: (response: z.infer<typeof mutationSchema>) => response.data,
      transformErrorResponse: transformApiError,
      invalidatesTags: (_result, error) => (error ? [] : ["FitnessJournal"]),
    }),
    saveFitnessWorkout: builder.mutation<null, DatedWorkout>({
      query: (body) => ({ url: `/api/v1/admin/fitness-journal/workouts`, method: "PUT", body }),
      rawResponseSchema: mutationSchema,
      transformResponse: (response: z.infer<typeof mutationSchema>) => response.data,
      invalidatesTags: (_result, error) => (error ? [] : ["FitnessJournal"]),
    }),
    checkInFitnessWorkout: builder.mutation<null, string>({
      query: (date) => ({
        url: `/api/v1/admin/fitness-journal/workouts/${date}/check-in`,
        method: "PATCH",
      }),
      rawResponseSchema: mutationSchema,
      transformResponse: (response: z.infer<typeof mutationSchema>) => response.data,
      invalidatesTags: (_result, error) => (error ? [] : ["FitnessJournal"]),
    }),
    importFitnessJournal: builder.mutation<null, JournalImport>({
      query: (body) => ({ url: `/api/v1/admin/fitness-journal/import`, method: "POST", body }),
      rawResponseSchema: mutationSchema,
      transformResponse: (response: z.infer<typeof mutationSchema>) => response.data,
      invalidatesTags: (_result, error) => (error ? [] : ["FitnessJournal"]),
    }),
  }),
});

export const {
  useGetPublicFitnessJournalQuery,
  useGetAdminFitnessJournalQuery,
  useAddFitnessMeasurementMutation,
  useSaveFitnessWorkoutMutation,
  useCheckInFitnessWorkoutMutation,
  useImportFitnessJournalMutation,
} = journalApi;

export function groupWorkoutWeeks(workouts: DatedWorkout[]) {
  const weeks = new Map<string, (Workout | null)[]>();
  for (const workout of workouts) {
    const date = parseDate(workout.date);
    const start = currentWeek(date);
    const dayIndex = getDayOfWeek(date, "en-GB");
    if (dayIndex > 4) continue;
    const key = start.toString();
    const week = weeks.get(key) ?? Array<Workout | null>(5).fill(null);
    week[dayIndex] = workout;
    weeks.set(key, week);
  }
  return weeks;
}

export function readLegacyImport(today: string): JournalImport {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(legacyStorageKey);
  } catch {
    // A browser may disable local storage.
  }
  const journal = readJournal(stored);
  return {
    measurements: journal.measurements.flatMap(
      ({ date, weight, bodyFat, skeletalMuscle, waist, note }) => {
        const entry = { date, weight, bodyFat, skeletalMuscle, waist, note };
        return date <= today && bodyMetrics.some((metric) => entry[metric] !== null) ? [entry] : [];
      }
    ),
    workouts: Object.entries(journal.weeks).flatMap(([key, workouts]) => {
      const start = parseDate(key);
      if (currentWeek(start).compare(start) !== 0) return [];
      return workouts.flatMap((workout, index) =>
        workout.state === "rest" || workout.title.trim()
          ? [
              {
                ...workout,
                date: start.add({ days: index }).toString(),
                exercises: workout.exercises ?? [],
              },
            ]
          : []
      );
    }),
  };
}
