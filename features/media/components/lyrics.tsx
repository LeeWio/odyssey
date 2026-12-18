"use client";

import { Button } from "@heroui/react";
import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { useLyricsQuery } from "@/lib/features/file/music-api";
import { parseLyrics } from "../core/lyrics";
import { useMediaPlayer } from "../hooks/use-media-player";

export function Lyrics({ fileName }: { fileName: string }) {
  const t = useTranslations("MusicPlayer");
  const { currentData, isError, refetch } = useLyricsQuery(fileName);
  const lines = useMemo(() => parseLyrics(currentData ?? ""), [currentData]);
  const { currentTime, seek } = useMediaPlayer();
  const active = lines.findLastIndex((line) => line.time !== null && line.time <= currentTime);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current;
    const line = el?.children[active] as HTMLElement | undefined;
    if (el && line) el.scrollTop = line.offsetTop - (el.clientHeight - line.offsetHeight) / 2;
  }, [active]);
  if (isError)
    return (
      <Button variant="ghost" onPress={() => void refetch()}>
        {t("retry")}
      </Button>
    );
  return (
    <div
      ref={list}
      className="relative min-h-0 overflow-y-auto overscroll-contain text-center text-sm motion-safe:scroll-smooth"
    >
      {lines.map(({ time, text }, i) =>
        time === null ? (
          <p key={i}>{text}</p>
        ) : (
          <Button
            size="sm"
            key={i}
            variant={i === active ? "secondary" : "ghost"}
            fullWidth
            onPress={() => seek(time)}
          >
            <span className="truncate">{text}</span>
          </Button>
        )
      )}
      {!lines.length && t(currentData === undefined ? "loading" : "noLyrics")}
    </div>
  );
}
