export const AUDIO_TITLE_LIMIT = 120;
export const AUDIO_PEAK_COUNT = 64;

export function audioSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const source = value.trim();
  if (/\s|\\/u.test(source)) return null;
  if (source.startsWith("/") && !source.startsWith("//")) return source;
  if (!/^https?:\/\//i.test(source)) return null;

  try {
    const url = new URL(source);
    return url.username || url.password ? null : source;
  } catch {
    return null;
  }
}

export function audioTitle(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, AUDIO_TITLE_LIMIT)
    : "";
}

export function audioFileLabel(fileName: unknown, source: string | null): string {
  const name = audioTitle(fileName);
  if (name) return name;

  try {
    const pathname = new URL(source ?? "", "https://localhost").pathname;
    return audioTitle(decodeURIComponent(pathname.split("/").pop() ?? ""));
  } catch {
    return "";
  }
}

export function audioDuration(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function audioPeaks(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== AUDIO_PEAK_COUNT) return null;
  return value.every(
    (peak) => typeof peak === "number" && Number.isFinite(peak) && peak >= 0 && peak <= 1
  )
    ? value
    : null;
}
