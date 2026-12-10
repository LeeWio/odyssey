export const CALLOUT_KINDS = ["note", "tip", "warning"] as const;
export type CalloutKind = (typeof CALLOUT_KINDS)[number];
type CalloutLanguage = "zh" | "en";

export function calloutKind(value: unknown): CalloutKind {
  return value === "warning" || value === "tip" ? value : "note";
}

export function labelLanguage(locale: unknown): CalloutLanguage {
  return typeof locale === "string" && /^zh(?:-|$)/i.test(locale) ? "zh" : "en";
}
