"use client";

import { AudioPlayer } from "@heroui-pro/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";
import { MediaPlayer } from "../core/media-player";
import type { MediaPlayerAPI, PlayerState } from "../types";
import { TrackCoverProvider } from "./cover-context";
import { MediaContext } from "./media-context";

export function MediaProvider({
  children,
  controls,
}: {
  children: ReactNode;
  controls: ReactNode;
}) {
  const t = useTranslations("MusicPlayer");
  const [state, setState] = useState<PlayerState>();
  const [player] = useState(() => new MediaPlayer(setState));
  const snapshot = state ?? player.getState();
  const track = snapshot.queue[snapshot.currentIndex];
  const metadata = useMemo(
    () =>
      track && {
        title: track.title,
        artist: track.artist,
        artwork: track.cover ? [{ src: track.cover }] : undefined,
      },
    [track]
  );

  useLayoutEffect(() => {
    player.playPendingTrack();
  }, [player, snapshot]);

  const actions = useMemo<MediaPlayerAPI>(
    () => ({
      enterArticle: (media, autoplay) => player.enterArticle(media, autoplay),
      setAutoplay: (allowed) => player.setAutoplay(allowed),
      toggleRepeat: () => player.toggleRepeat(),
      prepare: (media) => player.prepare(media),
      play: (media, index) => player.play(media, index),
      playAt: (index) => player.playAt(index),
      pause: () => player.pause(),
      resume: () => player.resume(),
      toggle: () => player.toggle(),
      toggleShuffle: () => player.toggleShuffle(),
      stop: () => player.stop(),
      next: () => player.next(),
      previous: () => player.previous(),
      seek: (seconds) => player.seek(seconds),
      setVolume: (volume) => player.setVolume(volume),
    }),
    [player]
  );
  const value = useMemo(() => ({ ...snapshot, ...actions }), [actions, snapshot]);

  return (
    <TrackCoverProvider>
      <MediaContext.Provider value={value}>
        {children}
        {/* Keep the audio mounted when the floating controls close. */}
        <AudioPlayer
          aria-label={t("title")}
          audioRef={player.attach}
          className="contents"
          color="current"
          duration={track?.duration}
          mediaMetadata={metadata}
          preload="none"
          src={track?.src}
          variant="compact"
        >
          {controls}
        </AudioPlayer>
      </MediaContext.Provider>
    </TrackCoverProvider>
  );
}
