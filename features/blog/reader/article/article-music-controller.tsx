"use client";

import { Button } from "@heroui/react";
import playIcon from "@iconify-icons/gravity-ui/play-fill";
import pauseIcon from "@iconify-icons/gravity-ui/pause-fill";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { useMediaPlayer } from "@/features/media/hooks/use-media-player";
import { toMediaTrack } from "@/features/media/hooks/use-home-music";
import type { ArticleMusic } from "@/lib/features/post";
import { selectIsMiniPlayerOpen, setMiniPlayerOpen } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

export function ArticleMusicController({
  music,
  articleId,
}: {
  music?: ArticleMusic | null;
  articleId: number;
}) {
  const t = useTranslations("MusicPlayer");
  const { enterArticle, currentMedia, playbackError, playing, buffering, toggle, play } =
    useMediaPlayer();
  const open = useAppSelector(selectIsMiniPlayerOpen);
  const dispatch = useAppDispatch();
  const title = t("article");
  const media = useMemo(
    () =>
      music?.tracks.length
        ? {
            id: `article-${articleId}`,
            title,
            type: "playlist" as const,
            loop: true,
            tracks: music.tracks.map(toMediaTrack),
          }
        : null,
    [articleId, music, title]
  );
  useEffect(() => {
    if (media) return enterArticle(media, !!music?.autoplay);
  }, [media, music?.autoplay, enterArticle]);
  if (!media || open) return null;
  const active = currentMedia === media;
  const running = active && (playing || buffering);
  return (
    <div className="fixed right-4 bottom-24 z-20 flex items-center gap-1 xl:bottom-6">
      <Button variant="secondary" size="sm" onPress={() => (active ? toggle() : play(media))}>
        <Icon aria-hidden="true" icon={running ? pauseIcon : playIcon} />
        {active && playbackError === "unavailable"
          ? t("retry")
          : t(running ? "pause" : "play")} · {title}
      </Button>
      {active && (
        <Button size="sm" variant="secondary" onPress={() => dispatch(setMiniPlayerOpen(true))}>
          {t("open")}
        </Button>
      )}
    </div>
  );
}
