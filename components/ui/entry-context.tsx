import {
  Cloud,
  FaceNeutral,
  FaceSad,
  FaceSmile,
  MapPin,
  Snowflake,
  Sun,
  Umbrella,
} from "@/components/icons/gravity";
import { Chip } from "@heroui/react";
import { useTranslations } from "next-intl";
import type { EntryContextData } from "@/lib/features/entry-context/entry-context-contract";

const moodIcons = { happy: FaceSmile, neutral: FaceNeutral, sad: FaceSad };
const weatherIcons = { clear: Sun, cloudy: Cloud, rain: Umbrella, snow: Snowflake };

export interface EntryContext {
  mood?: { label: string; expression?: keyof typeof moodIcons };
  place?: string;
  weather?: { label: string; condition?: keyof typeof weatherIcons };
}

const expressions = {
  HAPPY: "happy",
  CALM: "neutral",
  FOCUSED: "neutral",
  TIRED: "sad",
  SAD: "sad",
} as const;

export function useEntryContextDisplay(data?: EntryContextData | null): EntryContext | undefined {
  const t = useTranslations("EntryContext");
  if (!data) return undefined;
  const weather = data.weather;
  const condition = weather?.condition ?? "";
  const weatherIcon = /雪|snow/i.test(condition)
    ? "snow"
    : /雨|雷|rain|storm/i.test(condition)
      ? "rain"
      : /晴|clear|sun/i.test(condition)
        ? "clear"
        : "cloudy";
  return {
    mood: data.mood ? { label: t(data.mood), expression: expressions[data.mood] } : undefined,
    place: data.place?.label,
    weather: weather
      ? {
          label:
            weather.temperatureC == null ? condition : `${condition} · ${weather.temperatureC}°C`,
          condition: weatherIcon,
        }
      : undefined,
  };
}

export function MoodChip({ mood }: { mood: NonNullable<EntryContext["mood"]> }) {
  const MoodIcon = moodIcons[mood.expression ?? "neutral"];

  return (
    <Chip color="warning" variant="soft" className="max-w-[55%]">
      <MoodIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <Chip.Label className="min-w-0 truncate" title={mood.label}>
        {mood.label}
      </Chip.Label>
    </Chip>
  );
}

export function EntryContextChips({
  context,
  centered = false,
}: {
  context?: EntryContext;
  centered?: boolean;
}) {
  if (!context?.place && !context?.weather && !context?.mood) return null;
  const WeatherIcon = weatherIcons[context.weather?.condition ?? "cloudy"];

  return (
    <div
      className={`flex min-w-0 flex-wrap items-center gap-2 ${centered ? "justify-center" : ""}`}
    >
      {context.place ? (
        <Chip variant="soft" className="max-w-full">
          <MapPin aria-hidden="true" className="text-muted size-3.5 shrink-0" />
          <Chip.Label className="text-muted min-w-0 wrap-anywhere">{context.place}</Chip.Label>
        </Chip>
      ) : null}
      {context.weather ? (
        <Chip variant="soft" className="max-w-full">
          <WeatherIcon aria-hidden="true" className="text-muted size-3.5 shrink-0" />
          <Chip.Label className="text-muted min-w-0 wrap-anywhere">
            {context.weather.label}
          </Chip.Label>
        </Chip>
      ) : null}
      {context.mood ? <MoodChip mood={context.mood} /> : null}
    </div>
  );
}
