export function mediaSource(value: unknown): string | null {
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
