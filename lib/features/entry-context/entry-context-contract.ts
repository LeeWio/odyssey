import { z } from "zod";

export const moods = ["HAPPY", "CALM", "FOCUSED", "TIRED", "SAD"] as const;

const placeSchema = z.object({
  precision: z.enum(["CITY", "VENUE"]),
  label: z.string().max(100),
  adcode: z
    .string()
    .regex(/^\d{6}$/)
    .nullish(),
});

export const weatherSchema = z.object({
  condition: z.string().max(40),
  temperatureC: z.number().int().min(-100).max(80).nullish(),
  source: z.enum(["AMAP", "MANUAL"]),
  observedAt: z.string().nullish(),
});

export const entryContextSchema = z.object({
  mood: z.enum(moods).nullish(),
  place: placeSchema.nullish(),
  weather: weatherSchema.nullish(),
});

export const placeResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  district: z.string(),
  address: z.string(),
  adcode: z.string().regex(/^\d{6}$/),
});

export type EntryContextData = z.infer<typeof entryContextSchema>;
export type PlaceResult = z.infer<typeof placeResultSchema>;

export function cleanEntryContext(data: EntryContextData | null | undefined) {
  if (!data) return undefined;
  const weather = data.weather;
  const condition = weather?.condition.trim();
  return {
    mood: data.mood ?? null,
    place: data.place
      ? {
          precision: data.place.precision,
          label: data.place.label,
          adcode: data.place.adcode ?? null,
        }
      : null,
    weather:
      condition && weather
        ? {
            condition,
            source: weather.source,
            temperatureC: weather.temperatureC ?? null,
            observedAt: weather.observedAt ?? null,
          }
        : null,
  };
}

export function cityCode(adcode: string) {
  const province = adcode.slice(0, 2);
  return ["11", "12", "31", "50"].includes(province)
    ? province + "0000"
    : adcode.slice(0, 4) + "00";
}

export function entryContextChanged(
  current?: EntryContextData | null,
  previous?: EntryContextData | null
) {
  return (
    JSON.stringify(cleanEntryContext(current ?? {})) !==
    JSON.stringify(cleanEntryContext(previous ?? {}))
  );
}
