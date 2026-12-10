import { animate } from "motion/react";

export const CODE_MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export function transitionCodeHeight(root: HTMLElement, from: number, milliseconds: number) {
  const to = root.getBoundingClientRect().height;
  if (Math.abs(to - from) < 0.5) return;

  const reset = () => {
    root.style.removeProperty("height");
    root.style.removeProperty("overflow");
  };
  root.style.setProperty("height", `${from}px`);
  root.style.setProperty("overflow", "clip");
  const motion = animate(
    root,
    { height: [from, to] },
    { duration: milliseconds / 1000, ease: CODE_MOTION_EASE, onComplete: reset }
  );
  return () => {
    motion.stop();
    reset();
  };
}
