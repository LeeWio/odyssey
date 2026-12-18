"use client";

import { Waveform } from "@heroui-pro/react";
import volumeOff from "@iconify-icons/lucide/volume-x";
import volumeOn from "@iconify-icons/lucide/volume-2";
import settings from "@iconify-icons/lucide/settings-2";
import history from "@iconify-icons/lucide/history";
import lyricsIcon from "@iconify-icons/lucide/mic-2";
import { Lyrics } from "./lyrics";
import { Button, ListBox, ToggleButton, Slider, Switch, Label, Tooltip } from "@heroui/react";
import heart from "@iconify-icons/gravity-ui/heart";
import heartFill from "@iconify-icons/gravity-ui/heart-fill";
import shuffle from "@iconify-icons/lucide/shuffle";
import previous from "@iconify-icons/solar/skip-previous-bold";
import next from "@iconify-icons/solar/skip-next-bold";
import { Icon } from "@iconify/react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState, type Ref } from "react";

import { Check, ChevronDown, ListUl } from "@/components/icons/gravity";
import { useMediaPlayer } from "../hooks/use-media-player";
import { useSavedTracks } from "../hooks/use-saved-tracks";

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

// A single stable silhouette for tracks without normalized peak samples.
const fallbackPeaks = [
  0.09, 0.17, 0.28, 0.19, 0.36, 0.58, 0.42, 0.49, 0.24, 0.32, 0.18, 0.15, 0.29, 0.52, 0.39, 0.72,
  0.89, 0.56, 0.67, 0.42, 0.61, 0.37, 0.28, 0.41, 0.23, 0.12, 0.19, 0.34, 0.25, 0.54, 0.78, 0.48,
  0.62, 0.31, 0.2, 0.37, 0.49, 0.71, 0.55, 0.96, 0.68, 0.81, 0.53, 0.36, 0.59, 0.28, 0.4, 0.21,
  0.12, 0.08, 0.18, 0.33, 0.2, 0.47, 0.38, 0.64, 0.83, 0.52, 0.69, 0.41, 0.57, 0.32, 0.21, 0.36,
  0.51, 0.29, 0.46, 0.27, 0.18, 0.25, 0.13, 0.08,
];

function Timeline() {
  const t = useTranslations("MusicPlayer");
  const { currentTime, duration, playing, buffering, seek, queue, currentIndex } = useMediaPlayer();
  const peaks = queue[currentIndex]?.peaks;
  const [preview, setPreview] = useState<number>();
  const position = preview ?? currentTime;
  return (
    <div className="absolute inset-x-7 bottom-23 [--audio-player-waveform-width:100%]">
      <Waveform
        variant="static"
        size="md"
        color="current"
        aria-label={t("position")}
        duration={duration}
        value={position}
        isPlaying={playing && !buffering && preview === undefined}
        isDisabled={!duration}
        onChange={setPreview}
        onChangeEnd={(value) => {
          setPreview(undefined);
          seek(value);
        }}
      >
        <Waveform.Bars peaks={peaks?.length ? peaks : fallbackPeaks} />
        <Waveform.Playhead />
      </Waveform>
      <div className="text-muted mt-1 flex justify-between text-xs tabular-nums">
        <span>{formatTime(position)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}

interface Props {
  collapseRef: Ref<HTMLButtonElement>;
  onCollapse: () => void;
  showQueue: boolean;
  onQueueChange: (show: boolean) => void;
  height: number;
  width: number;
  reduced: boolean;
}

export function PlayerControls({
  collapseRef,
  onCollapse,
  showQueue,
  onQueueChange,
  height,
  width,
  reduced,
}: Props) {
  const t = useTranslations("MusicPlayer");
  const player = useMediaPlayer();
  const current = player.queue[player.currentIndex];
  const article = player.articleMedia;
  const { saved, toggleSaved } = useSavedTracks();
  const liked = saved.some((track) => track.src === current?.src);
  const present = useIsPresent();
  const queueButton = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<"queue" | "history" | "favorites" | "settings" | "lyrics">(
    "queue"
  );
  const items = view === "favorites" ? saved : view === "history" ? player.recent : player.queue;
  const beforeMute = useRef(1);
  const single = player.queue.length < 2;
  return (
    <motion.div
      inert={!present}
      className="absolute top-1/2 left-1/2 -translate-1/2"
      style={{ height, width }}
      initial={{ opacity: 0, y: reduced ? 0 : 10 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: reduced ? 0 : 0.23, delay: reduced ? 0 : 0.2, ease: "easeOut" },
      }}
      exit={{
        opacity: 0,
        y: reduced ? 0 : 10,
        transition: { duration: reduced ? 0 : 0.12, ease: "easeOut" },
      }}
    >
      <div className="absolute inset-x-3 top-3 z-10 flex justify-between">
        <Button
          ref={collapseRef}
          isIconOnly
          variant="ghost"
          aria-label={t("collapse")}
          onPress={onCollapse}
        >
          <ChevronDown aria-hidden="true" className="size-5" />
        </Button>
        <div className="flex items-center gap-1">
          {(
            [
              ["history", history],
              ["favorites", heart],
              ["lyrics", lyricsIcon],
              ["settings", settings],
            ] as const
          ).map(([key, icon]) =>
            key === "lyrics" && !current?.lyricsKey ? null : (
              <Tooltip key={key}>
                <ToggleButton
                  isIconOnly
                  variant="ghost"
                  size="sm"
                  aria-label={t(key)}
                  isSelected={showQueue && view === key}
                  onChange={(selected) => {
                    setView(key);
                    onQueueChange(selected);
                  }}
                >
                  <Icon icon={icon} aria-hidden="true" />
                </ToggleButton>
                <Tooltip.Content>{t(key)}</Tooltip.Content>
              </Tooltip>
            )
          )}
        </div>
        <Button
          ref={queueButton}
          isIconOnly
          variant="ghost"
          aria-label={t("queue")}
          aria-expanded={showQueue && view === "queue"}
          isDisabled={!current}
          onPress={() => {
            setView("queue");
            onQueueChange(view !== "queue" || !showQueue);
          }}
        >
          <ListUl aria-hidden="true" className="size-5" />
        </Button>
      </div>
      <AnimatePresence>
        {showQueue && (
          <motion.div
            key="queue"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.15 }}
            className="absolute inset-x-0 top-14 bottom-[202px] flex flex-col overflow-y-auto px-5"
          >
            {view === "queue" && article && article !== player.currentMedia && (
              <Button
                size="sm"
                variant="secondary"
                onPress={() => {
                  player.play(article);
                  onQueueChange(false);
                  queueButton.current?.focus();
                }}
              >
                {t("switchArticle")}
              </Button>
            )}
            {view === "settings" ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    aria-label={t(player.volume ? "mute" : "unmute")}
                    variant="ghost"
                    isIconOnly
                    onPress={() => {
                      if (player.volume) beforeMute.current = player.volume;
                      player.setVolume(player.volume ? 0 : beforeMute.current);
                    }}
                  >
                    <Icon icon={player.volume ? volumeOn : volumeOff} aria-hidden="true" />
                  </Button>
                  <Slider
                    className="min-w-0 flex-1"
                    value={Math.round(player.volume * 100)}
                    onChange={(v) => player.setVolume(Number(v) / 100)}
                  >
                    <Label>{t("volume")}</Label>
                    <Slider.Output />
                    <Slider.Track>
                      <Slider.Fill />
                      <Slider.Thumb />
                    </Slider.Track>
                  </Slider>
                </div>
                <Switch isSelected={player.autoplay} onChange={player.setAutoplay}>
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    {t("autoplay")}
                  </Switch.Content>
                </Switch>
                <Switch isSelected={player.repeatOne} onChange={player.toggleRepeat}>
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    {t("repeatOne")}
                  </Switch.Content>
                </Switch>
              </div>
            ) : view === "lyrics" ? (
              current?.lyricsKey ? (
                <Lyrics fileName={current.lyricsKey} />
              ) : (
                t("noLyrics")
              )
            ) : items.length === 0 ? (
              <p className="text-muted text-center text-sm">{t("noTracks")}</p>
            ) : (
              <ListBox
                aria-label={t(view)}
                selectionMode="none"
                className="min-h-0 flex-1 scrollbar-none overflow-y-auto overscroll-contain"
                onAction={(key) => {
                  if (view !== "queue")
                    player.play(
                      { id: view, title: t(view), type: "playlist", loop: true, tracks: items },
                      Number(key)
                    );
                  else if (Number(key) !== player.currentIndex) player.playAt(Number(key));
                  onQueueChange(false);
                  queueButton.current?.focus();
                }}
              >
                {items.map((track, index) => (
                  <ListBox.Item
                    key={track.src}
                    id={index}
                    textValue={track.title}
                    aria-current={track.id === current?.id ? "true" : undefined}
                  >
                    <span className="text-muted w-5 shrink-0 text-xs tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{track.title}</span>
                    {track.id === current?.id && <Check aria-hidden="true" />}
                  </ListBox.Item>
                ))}
              </ListBox>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <Timeline key={current?.src} />
      <div className="absolute inset-x-4 bottom-[35px] flex h-10 items-center justify-between">
        <ToggleButton
          isIconOnly
          variant="ghost"
          isDisabled={single}
          isSelected={player.shuffle}
          aria-label={t("shuffle")}
          onChange={player.toggleShuffle}
        >
          <Icon icon={shuffle} aria-hidden="true" className="size-4.5" />
        </ToggleButton>
        <Button
          isIconOnly
          variant="ghost"
          size="lg"
          isDisabled={!current}
          aria-label={t("previous")}
          onPress={player.previous}
        >
          <Icon icon={previous} aria-hidden="true" className="size-5" />
        </Button>
        <div className="w-13" aria-hidden="true" />
        <Button
          isIconOnly
          variant="ghost"
          size="lg"
          isDisabled={
            single ||
            (!player.currentMedia?.loop &&
              !player.shuffle &&
              player.currentIndex === player.queue.length - 1)
          }
          aria-label={t("next")}
          onPress={player.next}
        >
          <Icon icon={next} aria-hidden="true" className="size-5" />
        </Button>
        <ToggleButton
          isIconOnly
          variant="ghost"
          isDisabled={!current}
          aria-label={t(liked ? "saved" : "save")}
          isSelected={liked}
          onChange={() => toggleSaved(current)}
        >
          <Icon icon={liked ? heartFill : heart} aria-hidden="true" className="size-5" />
        </ToggleButton>
      </div>
    </motion.div>
  );
}
