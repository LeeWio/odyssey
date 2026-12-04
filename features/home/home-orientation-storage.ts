export const HOME_ORIENTATION_COOKIE = "odyssey_home_orientation_dismissed";

export const HOME_ORIENTATION_MAX_AGE = 365 * 24 * 60 * 60;
export const HOME_ORIENTATION_DOORS = [
  { destination: "chronicle", label: "writing" },
  { destination: "footprints", label: "footprints" },
  { destination: "uses", label: "tools" },
] as const;

export function dismissHomeOrientation(
  target: Pick<Document, "cookie"> | null | undefined = globalThis.document
): void {
  if (!target) return;

  try {
    target.cookie = `${HOME_ORIENTATION_COOKIE}=1; Path=/; Max-Age=${HOME_ORIENTATION_MAX_AGE}; SameSite=Lax`;
  } catch {
    // Private mode or blocked storage should not break the page.
  }
}
