import { useMemo } from "react";
import { useHomeMusicQuery } from "@/lib/features/file/music-api";
import type { ArticleMusicTrack } from "@/lib/features/post";
import type { MediaItem, MediaTrack } from "../types";

export function toMediaTrack(track: ArticleMusicTrack): MediaTrack {
  return {
    id: String(track.fileId),
    title: track.title,
    artist: track.artist,
    src: track.src,
    lyricsKey: track.lyricsKey ?? undefined,
    cover: track.cover ?? undefined,
    duration: track.duration ?? undefined,
    peaks: track.peaks ?? undefined,
  };
}

export function useHomeMusic(skip = false) {
  const { data, isLoading, isError, refetch } = useHomeMusicQuery(undefined, { skip });
  const playlist = useMemo<MediaItem>(
    () => ({
      id: "home-music",
      title: "Music",
      type: "playlist",
      loop: true,
      tracks: data?.map(toMediaTrack) ?? [],
    }),
    [data]
  );
  return { playlist, isLoading, isError, refetch };
}
