"use client";

import { Waveform } from "@heroui-pro/react";
import { Button, Card, ListBox, Separator, Typography } from "@heroui/react";
import play from "@iconify-icons/gravity-ui/play-fill";
import headphones from "@iconify-icons/lucide/headphones";
import repeat from "@iconify-icons/lucide/repeat-2";
import audioLines from "@iconify-icons/lucide/audio-lines";
import { Icon } from "@iconify/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Barcode } from "@/components/ui/lanyard-team";
import { useMediaPlayer } from "@/features/media/hooks/use-media-player";
import { useHomeMusic } from "@/features/media/hooks/use-home-music";
import { setMiniPlayerOpen } from "@/lib/features/ui";
import { useAppDispatch } from "@/lib/hooks";

const art = "/home/lanyard/music";
// Fallback when the upload has no waveform samples.
const peaks = [
  0.12, 0.2, 0.38, 0.23, 0.43, 0.6, 0.36, 0.2, 0.3, 0.63, 0.95, 0.54, 0.38, 0.55, 0.3, 0.27, 0.42,
  0.68, 0.51, 0.28, 0.38, 0.22, 0.58, 0.91, 0.56, 0.68, 1, 0.53, 0.39, 0.25, 0.45, 0.32, 0.23, 0.6,
  0.76, 0.43, 0.62, 0.34, 0.22, 0.38, 0.21, 0.17, 0.1,
];

function Print({ back = false }: { back?: boolean }) {
  const t = useTranslations("Home.lately.music");
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <Image
          alt=""
          src={art + "/band.webp"}
          width={636}
          height={258}
          unoptimized
          className={back ? "h-[20%] w-full object-cover object-top" : "h-[27%] w-full"}
        />
      </div>
      <Card.Header className="relative">
        <div className="flex h-8 items-center justify-between text-xs font-semibold text-white motion-safe:touch-pan-y">
          <span className="flex items-center gap-1">
            <Icon aria-hidden="true" icon={back ? repeat : headphones} className="size-4" />
            {back ? t("repeat") : t("daily")}
          </span>
          <span className="font-mono text-[10px] tracking-wider">{back ? "SIDE B" : "No. 01"}</span>
        </div>
      </Card.Header>
    </>
  );
}

export function MusicFront({ flip }: { flip: ReactNode }) {
  const t = useTranslations("MusicPlayer");
  const music = useTranslations("Home.lately.music");
  const player = useMediaPlayer();
  const { playlist, isLoading, isError } = useHomeMusic();
  const active = player.currentMedia?.id === playlist.id;
  const current = (active ? player.queue[player.currentIndex] : playlist.tracks[0]) ?? {
    id: "local-only",
    title: isLoading ? t("loading") : isError ? t("unavailable") : music("localTitle"),
    artist: music("localOnly"),
    cover: art + "/album0.webp",
    duration: 0,
    peaks: undefined,
    src: "",
  };
  const spinning = active && player.playing && !player.buffering;
  const [preview, setPreview] = useState<number>();
  return (
    <>
      <Print />
      <Card.Content className="relative min-h-0 items-center justify-between">
        <div aria-hidden="true" className="relative max-h-[56%] min-h-0 w-[88%] flex-1">
          <Image
            alt=""
            src={art + "/disc.webp"}
            width={330}
            height={330}
            unoptimized
            draggable={false}
            className="absolute inset-y-0 right-0 my-auto h-[93%] w-auto rounded-full motion-safe:animate-[spin_6s_linear_infinite]"
            style={{ animationPlayState: spinning ? "running" : "paused" }}
          />
          <Image
            alt=""
            src={current.cover ?? art + "/album0.webp"}
            width={330}
            height={330}
            unoptimized
            draggable={false}
            className="relative h-full w-auto rounded-sm shadow-md"
          />
        </div>
        <div className="w-full min-w-0 truncate text-center" aria-live="polite">
          <Typography className="truncate" weight="bold">
            {current.title}
          </Typography>
          <Typography className="truncate" type="body-xs" color="muted">
            {current.artist}
          </Typography>
        </div>
        <div className="w-full" inert={!active} data-seek="">
          <Waveform
            key={current.id}
            variant="static"
            size="sm"
            color="current"
            className="w-full text-rose-500 dark:text-rose-400"
            aria-label={t("position")}
            duration={active ? player.duration : current.duration}
            value={active ? (preview ?? player.currentTime) : 0}
            isPlaying={spinning && preview === undefined}
            onChange={setPreview}
            onChangeEnd={(value) => {
              setPreview(undefined);
              if (active) player.seek(value);
            }}
          >
            <Waveform.Bars peaks={current.peaks?.length ? current.peaks : peaks} />
            <Waveform.Playhead />
          </Waveform>
        </div>
      </Card.Content>
      <Card.Footer className="justify-between">
        <div className="flex flex-col gap-1">
          <Barcode seed={1} className="h-4 w-25" />
          <span className="text-muted font-mono text-[9px] tracking-widest">MUSIC　/　01</span>
        </div>
        {flip}
      </Card.Footer>
    </>
  );
}

export function MusicBack({ flip }: { flip: ReactNode }) {
  const t = useTranslations("MusicPlayer");
  const music = useTranslations("Home.lately.music");
  const dispatch = useAppDispatch();
  const player = useMediaPlayer();
  const { playlist, isLoading, isError } = useHomeMusic();
  const active = player.currentMedia?.id === playlist.id;
  const index = active
    ? playlist.tracks.findIndex((item) => item.id === player.queue[player.currentIndex]?.id)
    : 0;
  const playing = active && (player.playing || player.buffering);
  return (
    <>
      <Print back />
      <Card.Content className="min-h-0 justify-center overflow-hidden">
        <ListBox
          className="min-h-0 overflow-y-auto"
          aria-label={music("repeat")}
          selectionMode="none"
        >
          {playlist.tracks.map((item, i) => (
            <ListBox.Item
              key={item.id}
              id={item.id}
              textValue={item.title}
              aria-label={`${t(playing && i === index ? "pause" : "play")} ${item.title} · ${item.artist}`}
              onAction={() => {
                if (active && i === index) player.toggle();
                else player.play(playlist, i);
                dispatch(setMiniPlayerOpen(true));
              }}
            >
              <div className="flex w-full min-w-0 items-center gap-1.5">
                <Image
                  alt=""
                  src={item.cover ?? art + "/album0.webp"}
                  width={32}
                  height={32}
                  unoptimized
                  draggable={false}
                  className="size-8 shrink-0 rounded-sm"
                />
                <div className="flex min-w-0 flex-1 flex-col text-xs">
                  <span
                    className={
                      i === index
                        ? "truncate font-semibold text-rose-600 dark:text-rose-400"
                        : "truncate font-semibold"
                    }
                  >
                    {item.title}
                  </span>
                  <span className="text-muted truncate">{item.artist}</span>
                </div>
                {i === index ? (
                  <Icon
                    aria-hidden="true"
                    icon={playing ? audioLines : play}
                    className="size-4 shrink-0 text-rose-600 dark:text-rose-400"
                  />
                ) : (
                  <span className="text-muted text-[10px] tabular-nums">
                    {Math.floor((item.duration ?? 0) / 60)}:
                    {String(Math.floor(item.duration ?? 0) % 60).padStart(2, "0")}
                  </span>
                )}
              </div>
            </ListBox.Item>
          ))}
          {!playlist.tracks.length ? (
            <Typography color="muted" className="px-3 py-6 text-center text-sm">
              {isLoading ? t("loading") : isError ? t("unavailable") : music("localDescription")}
            </Typography>
          ) : null}
        </ListBox>
      </Card.Content>
      <Separator />
      <Card.Footer className="justify-between">
        <Button
          variant="ghost"
          size="sm"
          onPress={() => {
            if (playlist.tracks.length) player.prepare(playlist);
            dispatch(setMiniPlayerOpen(true));
          }}
        >
          <Icon aria-hidden="true" icon={play} />
          {t("open")}
        </Button>
        {flip}
      </Card.Footer>
    </>
  );
}
