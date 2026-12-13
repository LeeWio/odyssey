"use client";

import { Link } from "@heroui/react";
import { AudioPlayer, Waveform } from "@heroui-pro/react";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import {
  ArrowDownToLine,
  ArrowRotateRight,
  ArrowUpRightFromSquare,
} from "@/components/icons/gravity";
import {
  audioDuration,
  audioFileLabel,
  audioPeaks,
  audioSource,
  audioTitle,
} from "../utils/audio-attributes";

interface AudioPlayerBlockProps {
  src: string;
  attributes: Record<string, unknown>;
  canSelect: boolean;
}

export function AudioPlayerBlock({ attributes, canSelect, src }: AudioPlayerBlockProps) {
  const t = useTranslations("Article.audioPlayer");
  const format = useFormatter();
  const fileName = audioFileLabel(attributes.fileName, src);
  const title = audioTitle(attributes.title) || fileName || t("untitled");
  const [loadedDuration, setLoadedDuration] = useState<number | null>(null);
  const [isPlaying, setPlaying] = useState(false);
  const [isMuted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [hasError, setError] = useState(false);
  const knownDuration = audioDuration(attributes.duration);
  const peaks = audioPeaks(attributes.waveformPeaks);
  const metadata = useMemo(() => ({ title }), [title]);
  const updateError = useCallback((error: MediaError | null) => setError(Boolean(error)), []);
  const audioRef = useCallback((element: HTMLAudioElement | null) => {
    if (!element) return;
    const readDuration = () => setLoadedDuration(audioDuration(element.duration));
    const clearPlaybackError = () => setError(false);
    element.addEventListener("durationchange", readDuration);
    element.addEventListener("canplay", clearPlaybackError);
    return () => {
      element.removeEventListener("durationchange", readDuration);
      element.removeEventListener("canplay", clearPlaybackError);
      element.pause();
    };
  }, []);

  const fileSize =
    typeof attributes.fileSize === "number" && attributes.fileSize > 0
      ? format.number(attributes.fileSize / (attributes.fileSize < 1000 ** 2 ? 1000 : 1000 ** 2), {
          style: "unit",
          unit: attributes.fileSize < 1000 ** 2 ? "kilobyte" : "megabyte",
          maximumFractionDigits: 1,
        })
      : null;
  const isLocal = src.startsWith("/");
  const sourceAction = t(isLocal ? "download" : "openSource");
  const fileFormat = fileName.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toUpperCase();
  const description = [fileFormat, fileSize].filter(Boolean).join(" · ");

  return (
    <AudioPlayer
      aria-label={title}
      audioRef={audioRef}
      className="min-h-32 w-full"
      data-article-audio=""
      duration={knownDuration ?? undefined}
      mediaMetadata={metadata}
      preload="none"
      src={src}
      onError={updateError}
      onMuteChange={setMuted}
      onPlaybackRateChange={setRate}
      onPlayingChange={setPlaying}
    >
      <AudioPlayer.Meta data-drag-handle={canSelect ? "" : undefined}>
        <AudioPlayer.Title title={title}>{title}</AudioPlayer.Title>
        {description ? <AudioPlayer.Description>{description}</AudioPlayer.Description> : null}
        <AudioPlayer.Actions>
          <Link
            aria-label={sourceAction}
            className="inline-flex min-h-11 min-w-11 items-center justify-center"
            download={isLocal ? fileName || true : undefined}
            href={src}
            rel={isLocal ? undefined : "noopener noreferrer"}
            target={isLocal ? undefined : "_blank"}
          >
            {isLocal ? (
              <ArrowDownToLine aria-hidden="true" />
            ) : (
              <ArrowUpRightFromSquare aria-hidden="true" />
            )}
          </Link>
        </AudioPlayer.Actions>
      </AudioPlayer.Meta>
      <AudioPlayer.Controls data-audio-controls="">
        <AudioPlayer.PlayButton
          aria-label={t(hasError ? "retry" : isPlaying ? "pause" : "play")}
          className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          {hasError ? <ArrowRotateRight aria-hidden="true" /> : undefined}
        </AudioPlayer.PlayButton>
        <Waveform
          aria-label={t("position")}
          isDisabled={hasError || (!knownDuration && !loadedDuration)}
        >
          <Waveform.Bars peaks={peaks ?? undefined} />
          <Waveform.Playhead aria-label={t("position")}>
            <Waveform.PlayheadLabel />
          </Waveform.Playhead>
        </Waveform>
        <AudioPlayer.Time />
        <AudioPlayer.SpeedButton
          aria-label={t("speed", { rate: format.number(rate) })}
          isDisabled={hasError}
          className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        />
        <AudioPlayer.VolumeButton
          aria-label={t(isMuted ? "unmute" : "mute")}
          isDisabled={hasError}
          className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        />
      </AudioPlayer.Controls>
      {hasError ? (
        <div className="text-muted text-sm" role="alert">
          {t("playbackFailed")}
        </div>
      ) : null}
    </AudioPlayer>
  );
}

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function ReadingAudioBlock({ attributes }: { attributes: Record<string, unknown> }) {
  const t = useTranslations("Article.audioPlayer");
  const isHydrated = useSyncExternalStore(subscribe, client, server);
  const src = audioSource(attributes.src);
  if (!src) return <span className="text-muted text-sm">{t("unavailable")}</span>;
  if (isHydrated) return <AudioPlayerBlock attributes={attributes} canSelect={false} src={src} />;

  const title =
    audioTitle(attributes.title) || audioFileLabel(attributes.fileName, src) || t("untitled");
  return (
    <figure className="flex min-h-32 min-w-0 flex-col justify-center gap-2" data-article-audio="">
      <figcaption className="truncate text-sm font-medium">{title}</figcaption>
      {/* The native controls remain usable when JavaScript is unavailable. */}
      <audio aria-label={title} className="w-full" controls preload="none" src={src} />
    </figure>
  );
}
