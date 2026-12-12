"use client";

import pauseFillIcon from "@iconify-icons/gravity-ui/pause-fill";
import playFillIcon from "@iconify-icons/gravity-ui/play-fill";
import { Button, Tooltip } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useEffectEvent,
  useState,
  type FocusEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import type { CodePresentation } from "../utils/code-presentation";

export function useCodePlayback({
  root,
  settings,
  index,
  count,
  enabled,
  reduced,
  select,
  observe = enabled,
}: {
  root: RefObject<HTMLDivElement | null>;
  settings: CodePresentation;
  index: number;
  count: number;
  enabled: boolean;
  reduced: boolean;
  select: (next: number, automatic: boolean) => void;
  observe?: boolean;
}) {
  const t = useTranslations("CodeBlock");
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const canPlay = enabled && count > 1 && settings.autoplay && !reduced;
  const atEnd = !settings.loop && index === count - 1;
  const playing = canPlay && !paused && !atEnd;

  useEffect(() => {
    const element = root.current;
    if (!observe || !element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      setInView(Boolean(entry?.isIntersecting))
    );
    observer.observe(element);
    const visibility = () => setVisible(!element.ownerDocument.hidden);
    visibility();
    element.ownerDocument.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      element.ownerDocument.removeEventListener("visibilitychange", visibility);
    };
  }, [observe, root]);

  const advance = useEffectEvent(() => select((index + 1) % count, true));
  useEffect(() => {
    if (!playing || !inView || !visible || focused || (hovered && settings.pauseOnHover)) return;
    const timer = globalThis.setInterval(
      advance,
      Math.max(settings.interval, settings.duration + 250)
    );
    return () => globalThis.clearInterval(timer);
  }, [
    playing,
    inView,
    visible,
    focused,
    hovered,
    index,
    settings.duration,
    settings.interval,
    settings.pauseOnHover,
  ]);

  const label = t(playing ? "pausePlayback" : "playPlayback");
  return {
    inView,
    handlers: canPlay
      ? {
          onPointerEnter: (event: PointerEvent<HTMLDivElement>) => {
            if (event.pointerType !== "touch") setHovered(true);
          },
          onPointerLeave: () => setHovered(false),
          onFocusCapture: (event: FocusEvent<HTMLDivElement>) =>
            setFocused(!event.target.closest("[data-code-playback]")),
          onBlurCapture: (event: FocusEvent<HTMLDivElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          },
        }
      : undefined,
    control: canPlay ? (
      <Tooltip>
        <Button
          data-code-playback=""
          aria-label={label}
          isIconOnly
          variant="ghost"
          size="sm"
          onPress={() => {
            if (atEnd) select(0, false);
            setPaused(playing);
          }}
        >
          <Icon icon={playing ? pauseFillIcon : playFillIcon} aria-hidden />
        </Button>
        <Tooltip.Content>{label}</Tooltip.Content>
      </Tooltip>
    ) : undefined,
  };
}
