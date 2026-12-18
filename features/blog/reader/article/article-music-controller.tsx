"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { useMediaPlayer } from "@/features/media/hooks/use-media-player";
import { toMediaTrack } from "@/features/media/hooks/use-home-music";
import type { ArticleMusic } from "@/lib/features/post";

export function ArticleMusicController({
  music,
  articleId,
}: {
  music?: ArticleMusic | null;
  articleId: number;
}) {
  const t = useTranslations("MusicPlayer");
  const { enterArticle } = useMediaPlayer();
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
  return null;
}
