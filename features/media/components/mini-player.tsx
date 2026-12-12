"use client";

import broadcastSignalIcon from "@iconify-icons/gravity-ui/broadcast-signal";
import musicNoteIcon from "@iconify-icons/gravity-ui/music-note";
import pauseFillIcon from "@iconify-icons/gravity-ui/pause-fill";
import playFillIcon from "@iconify-icons/gravity-ui/play-fill";
import starIcon from "@iconify-icons/gravity-ui/star";
import starFillIcon from "@iconify-icons/gravity-ui/star-fill";
import { Icon } from "@iconify/react";

import { Button, Label, Sheet, Slider, Tooltip, type ButtonProps } from "@heroui/react";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { selectIsMiniPlayerOpen, setMiniPlayerOpen } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

const DEMO_TRACK = {
  title: "High Alone",
  artist: "Jackson Wang",
  cover: "/IMG_5332.JPG",
  duration: 193,
};

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function Control({
  label,
  children,
  className = "",
  onPress,
  pressed,
  size = "lg",
  variant = "ghost",
}: {
  label: string;
  children: ReactNode;
  className?: string;
  onPress: () => void;
  pressed?: boolean;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
}) {
  return (
    <Tooltip>
      <Button
        isIconOnly
        size={size}
        variant={variant}
        aria-label={label}
        aria-pressed={pressed}
        className={className || undefined}
        onPress={onPress}
      >
        {children}
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}

export const MiniPlayer: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(selectIsMiniPlayerOpen);
  const [playing, setPlaying] = useState(false);
  const [saved, setSaved] = useState(false);
  const [position, setPosition] = useState(104);
  const [outputSelected, setOutputSelected] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  return (
    <Sheet isOpen={isOpen} isDetached onOpenChange={(open) => dispatch(setMiniPlayerOpen(open))}>
      <Sheet.Backdrop isExiting>
        <Sheet.Content className="mx-auto w-[calc(100%-2rem)] max-w-md">
          <Sheet.Dialog>
            <Sheet.Handle />
            <Sheet.Heading className="sr-only">Now Playing</Sheet.Heading>
            <div className="grid gap-5 p-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="bg-surface-secondary relative grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl">
                  {coverFailed ? (
                    <Icon icon={musicNoteIcon} aria-hidden="true" />
                  ) : (
                    <Image
                      src={DEMO_TRACK.cover}
                      alt=""
                      fill
                      unoptimized
                      sizes="110px"
                      className="object-cover"
                      onError={() => setCoverFailed(true)}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-xl leading-tight font-semibold">
                      {DEMO_TRACK.title}
                    </h3>
                    <span
                      className="bg-foreground text-background grid size-7 shrink-0 place-items-center rounded text-sm font-bold"
                      aria-label="Explicit content"
                    >
                      E
                    </span>
                  </div>
                  <p className="text-muted mt-1 truncate text-sm">{DEMO_TRACK.artist}</p>
                </div>
                <span className="flex shrink-0 gap-1" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, index) => (
                    <span key={index} className="bg-muted size-1 rounded-full" />
                  ))}
                </span>
              </div>

              <Slider
                aria-label="Playback position"
                value={position}
                minValue={0}
                maxValue={DEMO_TRACK.duration}
                step={1}
                onChange={(value) => {
                  if (typeof value === "number") setPosition(value);
                }}
                className="flex w-full min-w-0 flex-row items-center justify-center gap-2"
              >
                <Label className="text-muted w-10 shrink-0 text-center text-xs font-normal tabular-nums">
                  {formatTime(position)}
                </Label>
                <Slider.Track className="min-w-0 flex-1">
                  <Slider.Fill />
                  <Slider.Thumb />
                </Slider.Track>
                <Slider.Output className="text-muted w-12 shrink-0 text-center text-xs tabular-nums">
                  {() => `−${formatTime(DEMO_TRACK.duration - position)}`}
                </Slider.Output>
              </Slider>

              <div className="grid grid-cols-5 items-center justify-items-center gap-2">
                <Control
                  label={saved ? "Remove from favorites" : "Add to favorites"}
                  pressed={saved}
                  className="text-muted"
                  onPress={() => setSaved(!saved)}
                >
                  {saved ? (
                    <Icon icon={starFillIcon} aria-hidden="true" />
                  ) : (
                    <Icon icon={starIcon} aria-hidden="true" />
                  )}
                </Control>
                <Control label="Previous track" className="" onPress={() => setPosition(0)}>
                  <Icon icon={playFillIcon} />
                </Control>
                <Control
                  label={playing ? "Pause" : "Play"}
                  size="lg"
                  variant="primary"
                  onPress={() => setPlaying(!playing)}
                >
                  {playing ? (
                    <Icon icon={pauseFillIcon} aria-hidden="true" />
                  ) : (
                    <Icon icon={playFillIcon} aria-hidden="true" />
                  )}
                </Control>
                <Control label="Next track" className="" onPress={() => setPosition(0)}>
                  <Icon icon={playFillIcon} />
                </Control>
                <Control
                  label="Audio output"
                  pressed={outputSelected}
                  className="text-muted"
                  onPress={() => setOutputSelected(!outputSelected)}
                >
                  <Icon icon={broadcastSignalIcon} aria-hidden="true" />
                </Control>
              </div>
            </div>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
};
