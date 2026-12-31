"use client";

import { useRef, type PointerEvent, type Ref } from "react";
import { motion, type MotionValue } from "motion/react";

interface Drag {
  id: number;
  start: number;
  startX: number;
  range: number;
  from: number;
  y: number;
  time: number;
  velocity: number;
}

/** Drag only the grip. The list retains its native touch scrolling. */
export function PanelHandle({
  ref,
  dismissLabel,
  amount,
  opacity,
  getRange,
  onDismiss,
  settle,
}: {
  ref?: Ref<HTMLButtonElement>;
  dismissLabel?: string;
  amount: MotionValue<number>;
  opacity: MotionValue<number>;
  getRange: () => number;
  onDismiss: () => void;
  settle: (open: boolean, velocity?: number) => void;
}) {
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  function release(event: PointerEvent<HTMLElement>, cancelled = false) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.removeAttribute("data-dragging");
    const speed = event.timeStamp - state.time > 80 ? 0 : state.velocity;
    const distance = event.clientY - state.start;
    if (
      !cancelled &&
      (distance >= Math.min(64, state.range * 0.35) || (distance > 24 && speed > 0.65))
    ) {
      dragged.current = true;
      onDismiss();
    } else {
      settle(true, cancelled ? 0 : (-speed * 1000) / state.range);
    }
  }

  const grip = {
    style: { opacity },
    "data-slot": "sheet-handle",
    className: "sheet__handle group focus-visible:outline-none",
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !event.isPrimary || drag.current) return;
      dragged.current = false;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.setAttribute("data-dragging", "");
      amount.stop();
      drag.current = {
        id: event.pointerId,
        start: event.clientY,
        startX: event.clientX,
        range: getRange(),
        from: amount.get(),
        y: event.clientY,
        time: event.timeStamp,
        velocity: 0,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const state = drag.current;
      if (!state || event.pointerId !== state.id) return;
      // A short drag should spring back even when the browser synthesizes a click.
      if (Math.hypot(event.clientX - state.startX, event.clientY - state.start) > 5)
        dragged.current = true;
      const elapsed = event.timeStamp - state.time;
      if (elapsed > 0) state.velocity = (event.clientY - state.y) / elapsed;
      state.time = event.timeStamp;
      state.y = event.clientY;
      amount.set(
        Math.min(1, Math.max(0, state.from - (event.clientY - state.start) / state.range))
      );
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => release(event),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
    onLostPointerCapture: (event: PointerEvent<HTMLElement>) => release(event, true),
    children: (
      <span
        data-slot="sheet-handle-bar"
        className="sheet__handle-bar group-focus-visible:outline-focus group-focus-visible:outline-2 group-focus-visible:outline-offset-4"
      />
    ),
  };

  if (!dismissLabel) return <motion.div {...grip} aria-hidden="true" />;
  return (
    <motion.button
      {...grip}
      type="button"
      ref={ref}
      aria-label={dismissLabel}
      onClick={(event) => {
        if (event.detail === 0 || !dragged.current) onDismiss();
      }}
    />
  );
}
