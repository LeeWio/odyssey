import { z } from "zod";
import {
  GitHubActivityResponseSchema,
  type GitHubActivityResponse,
} from "@/lib/features/github/github-contracts";

export const activityRefreshInterval = 60 * 60 * 1000;
const storageKey = "odyssey.github-activity";
const snapshotSchema = z.object({
  savedAt: z.number(),
  activity: GitHubActivityResponseSchema,
});

// RTK Query owns live data. Only keep the last public overview across reloads of this tab.
export function readActivitySnapshot() {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return;
    const result = snapshotSchema.safeParse(JSON.parse(raw));
    if (!result.success || !result.data.activity.available) return;
    const age = Date.now() - result.data.savedAt;
    if (age >= 0 && age < activityRefreshInterval) return result.data.activity;
  } catch {
    // Storage may be disabled or contain an incomplete previous write.
  }
}

export function saveActivitySnapshot(activity: GitHubActivityResponse, savedAt: number) {
  if (!activity.available) return;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ savedAt, activity }));
  } catch {
    // Refresh is still handled by RTK Query without browser storage.
  }
}
