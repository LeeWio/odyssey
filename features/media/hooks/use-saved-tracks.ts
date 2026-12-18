import { useLocalStorage } from "@mantine/hooks";
import { savedTracks } from "../core/player-storage";
import type { MediaTrack } from "../types";

function readSaved(value?: string) {
  try {
    return savedTracks.parse(JSON.parse(value ?? "[]"));
  } catch {
    return [];
  }
}

export function useSavedTracks() {
  const [saved, setSaved] = useLocalStorage<MediaTrack[]>({
    key: "odyssey_local_music_saved",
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
