"use client";

import { animate } from "motion/react";
import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { matchMorphTokens, splitMorphTokens } from "../utils/code-morph-tokens";

import { CODE_MOTION_EASE, transitionCodeHeight } from "../utils/code-transition";
type TokenSnapshot = {
  text: string;
  bounds: DOMRect;
  image: HTMLElement;
  visible: boolean;
  opacity: number;
};

function visibleSource(root: HTMLElement | null) {
  return Array.from(root?.querySelectorAll("pre[data-code-source]") ?? []).find(
    (source): source is HTMLElement =>
      source instanceof HTMLElement && source.getClientRects().length > 0
  );
}

function sourceClip(pre: HTMLElement) {
  const bounds = pre.getBoundingClientRect();
  const scroll = pre.closest("[data-code-scroll]")?.getBoundingClientRect();
  const top = Math.max(bounds.top, scroll?.top ?? bounds.top);
  const bottom = Math.min(bounds.top + pre.clientHeight, scroll?.bottom ?? bounds.bottom);
  return new DOMRect(bounds.left, top, pre.clientWidth, Math.max(0, bottom - top));
}

function tokenIsVisible(bounds: DOMRect, clip: DOMRect) {
  return (
    bounds.right > clip.left &&
    bounds.left < clip.right &&
    bounds.bottom > clip.top &&
    bounds.top < clip.bottom
  );
}

/** Measure native text through Ranges so ProseMirror keeps ownership of its editable markup. */
function nativeTokens(pre: HTMLElement, lineHeight: number): TokenSnapshot[] {
  const document = pre.ownerDocument;
  const code = pre.textContent ?? "";
  const tokens = splitMorphTokens(code);
  if (!tokens?.length) return [];
  const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const clip = sourceClip(pre);
  const colors = new Map<HTMLElement, string>();
  let node = walker.nextNode();
  let start = 0;

  const seek = (offset: number) => {
    while (node && start + (node.textContent?.length ?? 0) <= offset) {
      start += node.textContent?.length ?? 0;
      node = walker.nextNode();
    }
    return node;
  };
  return tokens.flatMap(({ start: offset, text }) => {
    const from = seek(offset);
    if (!from) return [];
    range.setStart(from, offset - start);
    const end = offset + text.length;
    const to = seek(end - 1);
    if (!to) return [];
    range.setEnd(to, end - start);
    const measurement = range.getBoundingClientRect();
    const bounds = new DOMRect(
      measurement.left,
      measurement.top - (lineHeight - measurement.height) / 2,
      measurement.width,
      lineHeight
    );
    const image = document.createElement("span");
    image.textContent = text;
    image.setAttribute("data-morph-token", "");
    const parent = from.parentElement;
    if (parent) {
      let color = colors.get(parent);
      if (!color) {
        color = getComputedStyle(parent).color;
        colors.set(parent, color);
      }
      image.style.color = color;
    }
    return [{ text, bounds, image, opacity: 1, visible: tokenIsVisible(bounds, clip) }];
  });
}

function transitionTokens(
  root: HTMLElement,
  layer: HTMLElement,
  before: TokenSnapshot[],
  milliseconds: number,
  nativeLineHeight: number | undefined,
  animations: { stop: () => void }[]
) {
  const source = visibleSource(root);
  if (!source) return;
  const native = nativeLineHeight ? nativeTokens(source, nativeLineHeight) : null;
  const after =
    native?.map((token) => token.image) ??
    Array.from(source.querySelectorAll<HTMLElement>("[data-morph-token]"));
  const duration = milliseconds / 1000;
  if (!before.length || !after.length) {
    const fade = animate(
      source,
      { opacity: [0.65, 1] },
      { duration: 0.14, ease: CODE_MOTION_EASE }
    );
    animations.push({
      stop: () => {
        fade.stop();
        source.style.removeProperty("opacity");
      },
    });
    return;
  }
  const matches = matchMorphTokens(
    before.map((token) => token.text),
    after.map((token) => token.textContent ?? "")
  );
  const origins = new Map(matches.map(([start, end]) => [end, before[start]!]));
  const retained = new Set(matches.map(([start]) => start));
  const positions =
    native?.map((token) => token.bounds) ?? after.map((node) => node.getBoundingClientRect());
  const origin = layer.getBoundingClientRect();
  const clip = sourceClip(source);
  layer.style.setProperty(
    "clip-path",
    `inset(${Math.max(0, clip.top - origin.top)}px ${Math.max(0, origin.right - clip.right)}px ${Math.max(0, origin.bottom - clip.bottom)}px ${Math.max(0, clip.left - origin.left)}px)`
  );
  animations.push({ stop: () => layer.style.removeProperty("clip-path") });
  const place = (image: HTMLElement, bounds: DOMRect) => {
    Object.assign(image.style, {
      position: "absolute",
      top: `${bounds.top - origin.top}px`,
      left: `${bounds.left - origin.left}px`,
    });
    layer.append(image);
  };

  if (native) {
    source.style.opacity = "0";
    const restore = () => {
      source.style.removeProperty("opacity");
      for (const { image } of native) image.remove();
    };
    const finish = setTimeout(restore, milliseconds);
    animations.push({
      stop: () => {
        clearTimeout(finish);
        restore();
      },
    });
  }

  after.forEach((node, i) => {
    const old = origins.get(i);
    const next = positions[i]!;
    if (native) {
      if (!native[i]?.visible) return;
      place(node, next);
    }
    const dx = old?.visible ? old.bounds.left - next.left : 0;
    const dy = old?.visible ? old.bounds.top - next.top : 0;
    if (old?.visible && Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2 && old.opacity === 1) return;
    const motion = animate(
      node,
      {
        transform: [`translate(${dx}px, ${dy}px)`, "translate(0px, 0px)"],
        opacity: [old?.visible ? old.opacity : 0, 1],
      },
      { duration, ease: CODE_MOTION_EASE }
    );
    animations.push({
      stop: () => {
        motion.stop();
        node.style.removeProperty("transform");
        node.style.removeProperty("opacity");
      },
    });
  });

  before.forEach((token, i) => {
    if (!token.visible || retained.has(i)) return;
    const { image, bounds } = token;
    place(image, bounds);
    Object.assign(image.style, {
      transform: "none",
      opacity: String(token.opacity),
    });
    const motion = animate(
      image,
      { opacity: [token.opacity, 0] },
      { duration: duration * 0.65, ease: "easeIn", onComplete: () => image.remove() }
    );
    animations.push({
      stop: () => {
        motion.stop();
        image.remove();
      },
    });
  });
}

export function useCodeMorph(
  viewport: RefObject<HTMLDivElement | null>,
  ghosts: RefObject<HTMLDivElement | null>,
  {
    step,
    animateTokens,
    animateHeight,
    milliseconds,
    nativeLineHeight,
  }: {
    step: string | number;
    animateTokens: boolean;
    animateHeight: boolean;
    milliseconds: number;
    nativeLineHeight?: number;
  }
) {
  const pending = useRef<{ height?: number; tokens?: TokenSnapshot[] } | null>(null);
  const animations = useRef<{ stop: () => void }[]>([]);
  const stopHeight = useRef<(() => void) | undefined>(undefined);
  const clear = useCallback(() => {
    for (const animation of animations.current) animation.stop();
    animations.current = [];
  }, []);
  const clearHeight = useCallback(() => {
    stopHeight.current?.();
    stopHeight.current = undefined;
  }, []);

  const capture = () => {
    const root = viewport.current;
    if (!root || (!animateTokens && !animateHeight)) return;
    // The current rendered height also captures an interrupted transition.
    const height = animateHeight ? root.getBoundingClientRect().height : undefined;
    const pre = animateTokens ? visibleSource(root) : undefined;
    if (!pre) {
      pending.current = { height };
      return;
    }
    if (nativeLineHeight) {
      pending.current = { height, tokens: nativeTokens(pre, nativeLineHeight) };
      return;
    }
    const clip = sourceClip(pre);
    const tokens = Array.from(
      pre.querySelectorAll<HTMLElement>("[data-morph-token]"),
      (element) => {
        const bounds = element.getBoundingClientRect();
        return {
          text: element.textContent ?? "",
          bounds,
          image: element.cloneNode(true) as HTMLElement,
          visible: tokenIsVisible(bounds, clip),
          opacity: Number(getComputedStyle(element).opacity),
        };
      }
    );
    pending.current = { height, tokens };
  };

  useLayoutEffect(() => {
    const before = pending.current;
    pending.current = null;
    clear();
    clearHeight();
    const root = viewport.current;
    if (!before || !root) return;
    const layer = ghosts.current;
    if (animateTokens && before.tokens && layer) {
      transitionTokens(
        root,
        layer,
        before.tokens,
        milliseconds,
        nativeLineHeight,
        animations.current
      );
    }
    if (animateHeight && before.height !== undefined) {
      stopHeight.current = transitionCodeHeight(root, before.height, milliseconds);
    }
  }, [
    animateHeight,
    animateTokens,
    clear,
    clearHeight,
    ghosts,
    milliseconds,
    nativeLineHeight,
    step,
    viewport,
  ]);

  useLayoutEffect(
    () => () => {
      clear();
      clearHeight();
    },
    [clear, clearHeight]
  );

  return { capture, clear };
}
