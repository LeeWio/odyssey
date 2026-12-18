import { z } from "zod";
import type { PlayerState } from "../types";

export const savedTracks = z.array(
  z.object({
    id: z.string(),
    src: z.string().min(1),
    title: z.string(),
    artist: z.string().optional(),
    duration: z.number().nonnegative().optional(),
    cover: z.string().optional(),
    lyricsKey: z.string().optional(),
    peaks: z.array(z.number()).max(128).optional(),
    coverFallbacks: z
      .array(z.url({ protocol: /^https$/ }))
      .optional()
      .catch(undefined),
  })
);

const session = z.object({
  id: z.string(),
  title: z.string(),
  tracks: savedTracks.min(1).max(200),
  index: z.number().int().nonnegative(),
  time: z.number().nonnegative(),
  loop: z.boolean(),
});

export function saveSession(state: PlayerState) {
  const media = state.currentMedia;
  if (!media || !state.queue.length || media.id.startsWith("article-")) return;
  try {
    sessionStorage.setItem(
      "odyssey_music_session",
      JSON.stringify({
        id: media.id,
        title: media.title,
        tracks: state.queue,
        index: state.currentIndex,
        time: state.currentTime,
        loop: !!media.loop,
      })
    );
  } catch {
    /* Playback works without storage. */
  }
}

export function readSession() {
  try {
    const saved = session.parse(
      JSON.parse(sessionStorage.getItem("odyssey_music_session") ?? "null")
    );
    if (saved.tracks[saved.index]) return saved;
  } catch {
    /* Ignore invalid or unavailable session data. */
  }
}
