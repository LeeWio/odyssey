import { useViewportSize } from "@mantine/hooks";
import { useSpring, useTransform, type MotionValue } from "motion/react";
import { useLayoutEffect } from "react";

export const playerSpring = { type: "spring", stiffness: 280, damping: 28, mass: 0.9 } as const;

export function playerSize(viewportWidth: number, viewportHeight: number) {
  return {
    compactWidth: Math.min(320, viewportWidth - 32),
    width: Math.min(370, viewportWidth - 16),
    height: Math.max(288, Math.min(420, viewportHeight - 24)),
  };
}

export function usePlayerMotion(
  expanded: boolean,
  reduced: boolean,
  expansion?: MotionValue<number>
) {
  const viewport = useViewportSize();
  const { compactWidth, width, height } = playerSize(
    viewport.width || window.innerWidth,
    viewport.height || window.innerHeight
  );
  const edge = compactWidth / 2 - 32;
  // The same spring expands the panel and lets the thumbnail spread behind its controls.
  const standalone = useSpring(0, { ...playerSpring, restDelta: 0.0001, restSpeed: 0.001 });
  const progress = expansion ?? standalone;
  const phase = useTransform(progress, [0, 1], [0, 1]);
  const arc = useTransform(phase, [0, 0.25, 0.45, 0.7, 1], [0, 0.8, 1, 0.5, 0]);
  const haze = useTransform(phase, [0, 0.42, 1], [0, 0.85, 1]);
  // Only the mask's alpha is used. Fade back to the Sheet's own surface by the
  // artist line, even on short screens where the title sits much higher.
  const maskImage = useTransform(() => {
    const amount = haze.get();
    if (!amount) return "none";
    const titleTop = ((height - 200) / height) * 100;
    const alpha = (opacity: number) => `rgb(0 0 0 / ${1 - amount * (1 - opacity)})`;
    return `linear-gradient(${alpha(0.38)} 10%, ${alpha(0.77)} ${titleTop * 0.48}%,
      ${alpha(0.88)} ${titleTop * 0.61}%, ${alpha(0.78)} ${titleTop * 0.73}%,
      ${alpha(0.24)} ${titleTop}%,
      ${alpha(0.1)} ${titleTop + 10}%, ${alpha(0)} 89%)`;
  });
  const playSize = useTransform(phase, [0, 1], [40, 52]);
  const textWidth = useTransform(() => {
    const start = compactWidth - (expansion ? 160 : 128);
    // Only give long names their full width after the play button has cleared the text.
    return (
      start -
      Math.min(52, Math.max(0, start - 140)) * arc.get() +
      Math.max(0, (phase.get() - 0.65) / 0.35) * (width - 48 - start)
    );
  });
  const line = { x: useTransform(phase, [0, 1], ["0%", "-50%"]), maxWidth: textWidth };

  const geometry = {
    width,
    height,
    edge,
    surface: {
      width: useTransform(() => compactWidth + (width - compactWidth) * phase.get()),
      height: useTransform(() => 64 + (height - 64) * phase.get()),
      borderRadius: useTransform(phase, [0, 1], [32, 27]),
    },
    cover: {
      width: useTransform(() => 40 + (width - 40) * phase.get()),
      height: useTransform(() => 40 + (height - 40) * phase.get()),
      borderRadius: useTransform(phase, [0, 1], [20, 27]),
      // Feather the moving edge only while the cover is crossing the panel.
      filter: useTransform(arc, (amount) => (amount ? `blur(${amount * 12}px)` : "none")),
    },
    // Overscan keeps the blur away from the edges. Lift the image's center above the title.
    artwork: {
      inset: useTransform(phase, [0, 1], ["0px", "-32px"]),
      x: useTransform(phase, [0, 1], [0, -14]),
      y: useTransform(phase, [0, 1], ["0%", "-16%"]),
      filter: useTransform(haze, [0, 1], ["blur(0px)", "blur(10px)"]),
    },
    maskImage,
    waveform: {
      y: useTransform(() => (32 - height / 2) * phase.get()),
    },
    text: { y: useTransform(arc, (value) => 16 * value), gap: useTransform(phase, [0, 1], [0, 3]) },
    title: {
      ...line,
      fontSize: useTransform(phase, [0, 1], [14, 19]),
      lineHeight: useTransform(phase, [0, 1], ["20px", "25px"]),
    },
    artist: {
      ...line,
      fontSize: useTransform(phase, [0, 1], [12, 14]),
      lineHeight: useTransform(phase, [0, 1], ["16px", "20px"]),
    },
    play: {
      width: playSize,
      height: playSize,
    },
  };

  // The derived values must be subscribed before an instant reduced-motion jump.
  useLayoutEffect(() => {
    const target = expanded ? 1 : 0;
    if (reduced) progress.jump(target);
    else progress.set(target);
  }, [expanded, progress, reduced]);
  return geometry;
}
