import { resolveAppLocale, type AppLocale } from "@/i18n/locale";

type JsonObject = Record<string, unknown>;

// Taxonomy labels can follow the interface language. Article fields are author-owned.
const LOCALIZED_FIELDS = ["name", "description"];

function localeCandidates(locale: string): string[] {
  const normalized = locale.toLowerCase();
  const base = normalized.split("-")[0];
  return Array.from(new Set([normalized, base, "en", "zh"]));
}

function pickTranslation(translations: JsonObject, locale: string): JsonObject | null {
  const normalizedTranslations = Object.fromEntries(
    Object.entries(translations).map(([key, value]) => [key.toLowerCase(), value])
  );
  for (const candidate of localeCandidates(locale)) {
    const value = normalizedTranslations[candidate];
    if (value && typeof value === "object" && !Array.isArray(value)) return value as JsonObject;
  }
  return null;
}

export function getRuntimeLocale(): AppLocale {
  if (typeof document !== "undefined") return resolveAppLocale(document.documentElement.lang);
  if (typeof navigator !== "undefined") return resolveAppLocale(navigator.language);
  return "en";
}

export function localizeApiPayload<T>(value: T, locale = getRuntimeLocale()): T {
  if (Array.isArray(value)) {
    let localized: unknown[] | undefined;
    for (let index = 0; index < value.length; index++) {
      const item = localizeApiPayload(value[index], locale);
      if (item !== value[index]) {
        (localized ??= value.slice())[index] = item;
      }
    }
    return (localized ?? value) as T;
  }
  if (!value || typeof value !== "object") return value;

  const source = value as JsonObject;
  let localized: JsonObject | undefined;
  for (const key of Object.keys(source)) {
    const item = source[key];
    if (!item || typeof item !== "object") continue;
    const child = localizeApiPayload(item, locale);
    if (child !== item) {
      localized ??= { ...source };
      localized[key] = child;
    }
  }
  const translations = (localized ?? source).translations;
  if (translations && typeof translations === "object" && !Array.isArray(translations)) {
    const selected = pickTranslation(translations as JsonObject, locale);
    if (selected) {
      for (const field of LOCALIZED_FIELDS) {
        const translated = selected[field];
        if (translated != null && translated !== (localized ?? source)[field]) {
          localized ??= { ...source };
          localized[field] = translated;
        }
      }
    }
  }
  return (localized ?? source) as T;
}
