import { useLocalStorage } from "@mantine/hooks";
import { z } from "zod";
import type { MediaTrack } from "../types";

const savedTracks = z.array(
  z.object({
    id: z.string(),
    src: z.string().min(1),
    title: z.string(),
    artist: z.string().optional(),
    duration: z.number().nonnegative().optional(),
    cover: z.string().optional(),
    coverFallbacks: z
      .array(z.url({ protocol: /^https$/ }))
      .optional()
      .catch(undefined),
  })
);

function readSaved(value?: string) {
  try {
    return savedTracks.parse(JSON.parse(value ?? "[]"));
  } catch {
    return [];
  }
}

export function useSavedTracks() {
  const [saved, setSaved] = useLocalStorage<MediaTrack[]>({
    key: "odyssey_music_saved",
    defaultValue: [],
    deserialize: readSaved,
    getInitialValueInEffect: false,
  });

  function toggleSaved(track: MediaTrack) {
    setSaved(
      saved.some((item) => item.src === track.src)
        ? saved.filter((item) => item.src !== track.src)
        : [track, ...saved]
    );
  }

  return { saved, toggleSaved };
}
