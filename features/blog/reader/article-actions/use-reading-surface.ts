"use client";

import { animate, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { use, useCallback, useLayoutEffect, useRef, useState } from "react";
import { RegisterPlayerDock } from "@/features/media/context/player-dock";
import { playerSize, playerSpring } from "@/features/media/hooks/use-player-motion";

export type Panel = "comments" | "outline" | "more";
type PanelState = { kind: Panel; closing: boolean };
const spring = {
  type: "spring",
  stiffness: 480,
  damping: 38,
  mass: 0.85,
  restDelta: 0.001,
  restSpeed: 0.01,
} as const;

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function actionCenter(row: HTMLElement | null, name: string) {
  const button = row?.querySelector<HTMLElement>(`[data-reading-action="${name}"]`);
  if (!button || !row) return 0;
  const rect = button.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  return rect.left + rect.width / 2 - (bounds.left + bounds.width / 2);
}

function viewport() {
  const visual = window.visualViewport;
  const height = visual?.height ?? window.innerHeight;
  return {
    width: window.innerWidth,
    height,
    bottom: Math.max(0, window.innerHeight - height - (visual?.offsetTop ?? 0)),
  };
}

function useViewport() {
  const [size, setSize] = useState(viewport);
  useLayoutEffect(() => {
    const update = () => setSize(viewport());
    const visual = window.visualViewport;
    visual?.addEventListener("resize", update);
    visual?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      visual?.removeEventListener("resize", update);
      visual?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return size;
}

function usePlayerDock() {
  const register = use(RegisterPlayerDock);
  const host = useRef<HTMLDivElement>(null);
  const reveal = useSpring(0, spring);
  const expansion = useSpring(0, { ...playerSpring, restDelta: 0.0001, restSpeed: 0.001 });
  const artworkOrigin = useMotionValue(0);
  const playOrigin = useMotionValue(0);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element || !register) return;
    register({ element, reveal, expansion, artworkOrigin, playOrigin });
    return () => register((current) => (current?.element === element ? null : current));
  }, [register, reveal, expansion, artworkOrigin, playOrigin]);
  return { host, reveal, expansion, artworkOrigin, playOrigin };
}

// Measured independently of the clipping surface. Text, icons and scroll positions
// never inherit a parent scale, even when the target changes during a gesture.
export function useReadingSurface(
  playerOpen: boolean,
  reduced: boolean,
  headingCount: number,
  moreHeight: number
) {
  const view = useViewport();
  const tools = useRef<HTMLDivElement>(null);
  const toolWidth = useMotionValue(0);
  const toolHeight = useMotionValue(0);
  const origin = useMotionValue(0);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const amount = useMotionValue(0);
  const { host, reveal, expansion, artworkOrigin, playOrigin } = usePlayerDock();
  const kind = panel?.kind;
  const active = panel && !panel.closing ? panel.kind : null;

  useLayoutEffect(() => {
    const row = tools.current;
    if (!row) return;
    const measure = () => {
      toolWidth.set(row.offsetWidth);
      toolHeight.set(row.offsetHeight);
      if (kind) origin.set(actionCenter(row, kind));
      artworkOrigin.set(actionCenter(row, "music"));
      playOrigin.set(actionCenter(row, "progress"));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [kind, toolWidth, toolHeight, origin, artworkOrigin, playOrigin]);

  const settle = useCallback(
    (open: boolean, velocity = 0) => {
      const finish = () => {
        if (!open) setPanel((current) => (current?.closing ? null : current));
      };
      const target = open ? 1 : 0;
      if (reduced || amount.get() === target) {
        amount.jump(target);
        finish();
        return;
      }
      animate(amount, target, {
        ...spring,
        // Give the longer opening path more time than a dismissal or a short snap-back.
        ...(open && amount.get() === 0 ? { stiffness: 340, damping: 32 } : {}),
        velocity,
        onComplete: finish,
      });
    },
    [amount, reduced]
  );

  const openPanel = (kind: Panel) => {
    // Hand off the glyph at its exact position before the first frame.
    origin.set(actionCenter(tools.current, kind));
    setPanel({ kind, closing: false });
  };
  const closePanel = useCallback(() => {
    setPanel((current) => current && { ...current, closing: true });
  }, []);
  const panelWidth = Math.min(
    view.width - 16,
    kind === "comments" ? 512 : kind === "outline" ? 400 : 336
  );
  // A late collections response can change the menu while it is already open.
  const menuHeight = useSpring(moreHeight, spring);
  useLayoutEffect(() => {
    if (reduced || kind !== "more" || amount.get() === 0) menuHeight.jump(moreHeight);
    else menuHeight.set(moreHeight);
  }, [amount, kind, menuHeight, moreHeight, reduced]);
  const panelHeight = useTransform(menuHeight, (menu) => {
    const desired =
      kind === "comments" ? 456 : kind === "outline" ? 120 + Math.min(7, headingCount) * 46 : menu;
    return Math.min(desired, view.height - 64);
  });
  const player = playerSize(view.width, view.height);
  const music = useTransform(reveal, [0, 1], [0, 1]);
  const expanded = useTransform(expansion, [0, 1], [0, 1]);
  const phase = useTransform(amount, [0, 1], [0, 1]);
  const breadth = useTransform(phase, [0, 0.55, 1], [0, 0.78, 1]);
  const width = useTransform(() =>
    mix(
      mix(toolWidth.get(), panelWidth, breadth.get()),
      mix(player.compactWidth, player.width, expanded.get()),
      music.get()
    )
  );
  const height = useTransform(() =>
    mix(
      mix(toolHeight.get(), panelHeight.get(), phase.get()),
      mix(64, player.height, expanded.get()),
      music.get()
    )
  );
  const borderRadius = useTransform(() => {
    // Keep the theme's attached-toolbar radius, including square themes.
    const factor = mix(mix(3, 3.25, breadth.get()), mix(4, 3.375, expanded.get()), music.get());
    return `calc(var(--radius) * ${factor})`;
  });
  const departure = useTransform(() => Math.max(phase.get(), music.get()));
  const toolStyle = {
    opacity: useTransform(departure, [0, 0.32], [1, 0]),
    y: useTransform(phase, [0, 0.45], [0, 8]),
  };
  const panelStyle = {
    opacity: useTransform(music, [0, 0.48], [1, 0]),
    width: panelWidth,
  };
  const travel = useTransform(phase, [0, 0.55], [0, 1]);
  const markerStyle = {
    x: useTransform(() => mix(origin.get(), 29 - panelWidth / 2, travel.get())),
    y: useTransform(() => mix(toolHeight.get() / 2, 45, travel.get())),
  };
  // Subscribe all dependent values before a reduced-motion jump.
  useLayoutEffect(() => {
    const target = playerOpen ? 1 : 0;
    if (reduced) reveal.jump(target);
    else reveal.set(target);
    if (!playerOpen) {
      if (reduced) expansion.jump(0);
      else expansion.set(0);
    }
  }, [reduced, playerOpen, reveal, expansion]);
  useLayoutEffect(() => {
    if (!panel) return;
    // Start the first spring on a fresh frame after mounting the composer.
    // A reversal or an accessibility preference change must take effect now.
    if (!reduced && !panel.closing && amount.get() === 0) {
      const frame = requestAnimationFrame(() => settle(true));
      return () => cancelAnimationFrame(frame);
    }
    settle(!panel.closing, amount.getVelocity());
  }, [amount, panel, reduced, settle]);

  return {
    tools,
    host,
    active,
    kind,
    openPanel,
    closePanel,
    amount,
    settle,
    phase,
    dragRange: () => Math.max(1, panelHeight.get() - toolHeight.get()),
    bottom: view.bottom,
    surface: { width, height, borderRadius },
    toolStyle,
    panelStyle,
    markerStyle,
  };
}

export function usePanelReveal(phase: MotionValue<number>) {
  return {
    header: { opacity: useTransform(phase, [0.54, 0.84], [0, 1]) },
    body: {
      opacity: useTransform(phase, [0.48, 0.94], [0, 1]),
      y: useTransform(phase, [0.46, 1], [10, 0]),
    },
    footer: {
      opacity: useTransform(phase, [0.27, 0.66], [0, 1]),
      y: useTransform(phase, [0.12, 1], [9, 0]),
    },
  };
}
