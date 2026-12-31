"use client";

import { AudioPlayer, Waveform } from "@heroui-pro/react";
import { Button, CloseButton, sheetVariants } from "@heroui/react";
import playIcon from "@iconify-icons/gravity-ui/play-fill";
import pauseFillIcon from "@iconify-icons/gravity-ui/pause-fill";
import { Icon } from "@iconify/react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  MotionConfig,
  useIsPresent,
  useTransform,
  useMotionValue,
} from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { ArrowRotateRight } from "@/components/icons/gravity";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { selectIsMiniPlayerOpen, setMiniPlayerOpen } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import type { PlayerDock } from "../context/player-dock";
import { useHomeMusic } from "../hooks/use-home-music";
import { useMediaPlayer } from "../hooks/use-media-player";
import { playerSpring, usePlayerMotion } from "../hooks/use-player-motion";
import { PlayerControls } from "./player-controls";
import { TrackCover } from "./track-cover";

const sheet = sheetVariants();

const Title = motion.create(AudioPlayer.Title);
const Artist = motion.create(AudioPlayer.Description);

export function MiniPlayer({ dock }: { dock?: PlayerDock }) {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(selectIsMiniPlayerOpen);
  const reduced = useReducedMotionPreference();
  const { queue, prepare } = useMediaPlayer();
  const { playlist, isLoading, isError, refetch } = useHomeMusic(!isOpen || queue.length > 0);
  useEffect(() => {
    if (isOpen && playlist.tracks.length) prepare(playlist);
  }, [isOpen, playlist, prepare, queue.length]);
  return (
    <MotionConfig reducedMotion="user" transition={reduced ? { duration: 0 } : playerSpring}>
      <AnimatePresence>
        {isOpen && (
          <FloatingPlayer
            key="music-player"
            dock={dock}
            reduced={reduced}
            onDismiss={() => dispatch(setMiniPlayerOpen(false))}
            loading={isLoading}
            catalogError={isError}
            onRetry={() => void refetch()}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function FloatingPlayer({
  dock,
  reduced,
  onDismiss,
  onRetry,
  loading,
  catalogError,
}: {
  dock?: PlayerDock;
  reduced: boolean;
  onDismiss: () => void;
  onRetry: () => void;
  loading: boolean;
  catalogError: boolean;
}) {
  const t = useTranslations("MusicPlayer");
  const { queue, currentIndex, playing, buffering, playbackError } = useMediaPlayer();
  const current = queue[currentIndex];
  const chart = t("recommendations");
  const description = catalogError
    ? t("unavailable")
    : !current
      ? t("empty")
      : playbackError
        ? t(playbackError === "blocked" ? "blocked" : "failed")
        : current?.artist;
  const [expanded, setExpanded] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const busy = !showQueue && (loading || buffering);
  const present = useIsPresent();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const collapseButton = useRef<HTMLButtonElement>(null);
  const {
    width,
    height,
    edge,
    surface,
    cover,
    artwork,
    maskImage,
    waveform,
    text,
    title,
    artist,
    play,
  } = usePlayerMotion(expanded, reduced, dock?.expansion);

  const fullyOpen = useMotionValue(1);
  const reveal = dock?.reveal ?? fullyOpen;
  const artworkX = useTransform(
    () => (1 - reveal.get()) * ((dock?.artworkOrigin.get() ?? 0) + edge)
  );
  const playX = useTransform(() => (1 - reveal.get()) * ((dock?.playOrigin.get() ?? 0) - edge));
  const iconScale = useTransform(reveal, [0, 1], [0.48, 1]);
  const iconOpacity = useTransform(reveal, [0.08, 0.55], [0, 1]);
  const metadataOpacity = useTransform(reveal, [0.5, 0.94], [0, 1]);
  const closeLabel = t("dismiss");

  useLayoutEffect(() => {
    if (dock) return;
    const previous = document.activeElement;
    const root = panel.current;
    return () => {
      if (previous instanceof HTMLElement && root?.contains(document.activeElement)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [dock]);

  useLayoutEffect(() => {
    if (present) (expanded ? collapseButton : expandButton).current?.focus({ preventScroll: true });
  }, [expanded, present]);

  function collapse() {
    setShowQueue(false);
    setExpanded(false);
  }

  useEffect(() => {
    if (!present) return;
    function handleOutside(event: PointerEvent) {
      if (panel.current?.contains(event.target as Node)) return;
      if (expanded) collapse();
      else onDismiss();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      if (showQueue) setShowQueue(false);
      else if (expanded) collapse();
      else onDismiss();
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [expanded, showQueue, present, onDismiss]);

  // Project fixed-size centers, not the growing surface. Each child changes its real
  // dimensions independently, so neither the icons nor the text inherit a scale.
  function anchor(name: string, x: number, y: number) {
    return {
      layoutId: name,
      layout: "position" as const,
      layoutDependency: expanded,
      "data-player-part": name,
      className: `absolute top-1/2 left-1/2 grid size-0.5 place-content-center ${name === "play" ? "" : "pointer-events-none"}`,
      style: { marginLeft: x - 1, marginTop: y - 1 },
    };
  }

  const fade = { duration: reduced ? 0 : 0.16 };

  return (
    <LayoutGroup id={id} inherit={false}>
      <motion.div
        layoutRoot
        className={
          dock
            ? "absolute inset-0"
            : sheet.overlay({
                className:
                  "pointer-events-none fixed inset-0 flex items-end justify-center pb-[max(1rem,env(safe-area-inset-bottom,0px))]",
              })
        }
        initial={dock ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={fade}
        inert={!present}
      >
        {!dock && (
          <motion.div
            aria-hidden="true"
            className="bg-backdrop absolute inset-0 backdrop-blur-[2px]"
            initial={false}
            animate={{ opacity: expanded ? 1 : 0 }}
            transition={{ duration: reduced ? 0 : 0.26 }}
          />
        )}
        {/* Reuse the Sheet surface without its modal scroll lock or swipe transforms. */}
        <motion.div
          ref={panel}
          role="dialog"
          aria-label={t("title")}
          data-expanded={expanded}
          className={
            dock ? "relative size-full" : sheet.dialog({ className: "pointer-events-auto" })
          }
          style={dock ? undefined : surface}
        >
          {!expanded && (
            <Button
              variant="ghost"
              ref={expandButton}
              aria-label={t("expand") + " · " + (current?.title ?? chart)}
              aria-expanded={false}
              className="absolute inset-0 size-full"
              onPress={() => setExpanded(true)}
            />
          )}
          <motion.div {...anchor("artwork", expanded ? 0 : -edge, 0)}>
            <motion.div
              style={{ ...cover, x: artworkX, scale: iconScale, opacity: iconOpacity }}
              className="relative overflow-hidden"
            >
              <motion.div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ maskImage }}
                initial={false}
                animate={{ opacity: showQueue ? 0.12 : 1 }}
                transition={fade}
              >
                <motion.div data-player-artwork="" style={artwork} className="absolute">
                  <TrackCover
                    track={current && (!dock || current.cover) ? current : { cover: "/music.webp" }}
                    showFallbackIcon={!expanded}
                    className="from-accent/25 size-full bg-linear-to-br via-transparent to-transparent"
                  />
                </motion.div>
              </motion.div>
              <motion.div
                style={waveform}
                aria-hidden={!busy}
                data-busy={busy}
                className="bg-overlay/80 text-overlay-foreground absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full opacity-0 data-[busy=true]:opacity-100 motion-safe:transition-opacity motion-safe:duration-150"
              >
                <Waveform
                  variant="live"
                  state={busy ? "processing" : "idle"}
                  size="sm"
                  color="current"
                  className="w-6"
                  aria-label={t("loading")}
                />
              </motion.div>
            </motion.div>
          </motion.div>

          <motion.div
            {...anchor("metadata", expanded ? 0 : 32 - edge, expanded ? height / 2 - 176 : 0)}
            aria-live="polite"
            aria-atomic="true"
          >
            <motion.div
              style={{ ...text, x: artworkX, opacity: metadataOpacity }}
              className="flex w-0 flex-col items-start"
            >
              <Title style={title} title={current?.title} className="w-max">
                {current?.title ?? chart}
              </Title>
              <Artist style={artist} className="w-max">
                {loading ? t("loading") : description}
              </Artist>
            </motion.div>
          </motion.div>
          {dock && !expanded && (
            <motion.div
              className="absolute top-1/2 right-15 -translate-y-1/2"
              style={{ opacity: metadataOpacity }}
            >
              <CloseButton aria-label={closeLabel} onPress={onDismiss} />
            </motion.div>
          )}
          <AnimatePresence>
            {expanded && (
              <PlayerControls
                key="controls"
                collapseRef={collapseButton}
                onCollapse={collapse}
                showQueue={showQueue}
                onQueueChange={setShowQueue}
                height={height}
                width={width}
                reduced={reduced}
              />
            )}
          </AnimatePresence>
          <motion.div {...anchor("play", expanded ? 0 : edge, expanded ? height / 2 - 55 : 0)}>
            <motion.div
              style={{ ...play, x: playX, scale: iconScale, opacity: iconOpacity }}
              className="[--audio-player-play-size:100%]"
            >
              {!current ? (
                <Button
                  isIconOnly
                  variant="secondary"
                  className="size-full"
                  aria-label={t(catalogError ? "retry" : "play")}
                  isDisabled={!catalogError}
                  onPress={onRetry}
                >
                  {catalogError ? (
                    <ArrowRotateRight aria-hidden="true" />
                  ) : (
                    <Icon icon={playIcon} aria-hidden="true" />
                  )}
                </Button>
              ) : (
                <AudioPlayer.PlayButton
                  aria-label={t(
                    playbackError === "unavailable"
                      ? "retry"
                      : playing || buffering
                        ? "pause"
                        : "play"
                  )}
                >
                  {playbackError === "unavailable" ? (
                    <ArrowRotateRight aria-hidden="true" />
                  ) : buffering ? (
                    <Icon icon={pauseFillIcon} aria-hidden="true" />
                  ) : undefined}
                </AudioPlayer.PlayButton>
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </LayoutGroup>
  );
}
