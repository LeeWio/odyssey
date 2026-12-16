"use client";

import { cancelFrame, frame, type FrameData } from "motion/react";
import { useEffect, useRef } from "react";

const angle = 99;
const bounce = 0.92;
const stagger = 0.16;
const span = 0.5;
const dim = 0.5;
const stiffness = 150;
const damping = 2 * Math.sqrt(stiffness) * (1 - bounce * 0.62);
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function usePopupCards(reducedMotion: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = ref.current;
    if (!grid || reducedMotion) return;

    const elements = grid.querySelectorAll<HTMLElement>(":scope > [data-slot=card]");
    const cards = Array.from(elements, (element, index) => ({
      element,
      // Keep the demo's deterministic shuffle when scrolling back through the grid.
      delay: ((index * 7 + 3) % elements.length) / Math.max(1, elements.length - 1),
      left: 0,
      top: 0,
      w: 0,
      h: 0,
      side: 1,
      position: 0,
      velocity: 0,
      leanX: 0,
      leanY: 0,
    }));
    let pointer: PointerEvent | null = null;
    let visible = false;

    const measure = () => {
      // Transforms change a card's bounding box, so measure the whole grid at rest.
      const transforms = cards.map(({ element }) => element.style.transform);
      for (const { element } of cards) element.style.transform = "none";
      const bounds = grid.getBoundingClientRect();
      for (const card of cards) {
        const box = card.element.getBoundingClientRect();
        card.left = box.left - bounds.left;
        card.top = box.top - bounds.top;
        card.w = box.width;
        card.h = box.height;
        card.side = card.left + card.w / 2 < bounds.width / 2 ? -1 : 1;
      }
      cards.forEach(({ element }, index) => {
        element.style.transform = transforms[index];
      });
      grid.style.perspective = `${Math.max(900, bounds.width * 1.2)}px`;
    };

    const update = ({ delta }: FrameData) => {
      const dt = Math.min(0.05, delta / 1000);
      const viewport = window.innerHeight;
      // Earlier sections can stream in and move the grid without resizing its cards.
      const bounds = grid.getBoundingClientRect();
      const ease = 1 - Math.exp(-dt * 7);
      // Substeps keep the spring stable on slow frames.
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const step = dt / steps;
      let moving = false;
      let rise = 0;
      for (const card of cards) {
        const { w, h, side } = card;
        const left = bounds.left + card.left;
        const top = bounds.top + card.top;
        const raw = (viewport - top - h * 0.3) / (viewport * span);
        const target = clamp(raw * (1 + stagger * 2) - card.delay * stagger * 2);
        if (Math.abs(target - card.position) > 0.001 || Math.abs(card.velocity) > 0.001) {
          moving = true;
        }
        for (let i = 0; i < steps; i++) {
          card.velocity += (stiffness * (target - card.position) - damping * card.velocity) * step;
          card.position += card.velocity * step;
        }
        const x = clamp(card.position, -0.1, 1.2);
        rise += clamp(x) / cards.length;

        const px = pointer ? pointer.clientX - left : -1;
        const py = pointer ? pointer.clientY - top : -1;
        const over = x > 0.9 && px > 0 && px < w && py > 0 && py < h;
        const nx = over ? (px / w) * 2 - 1 : 0;
        const ny = over ? (py / h) * 2 - 1 : 0;
        if (Math.abs(nx - card.leanX) + Math.abs(ny - card.leanY) > 0.001) moving = true;
        card.leanX += (nx - card.leanX) * ease;
        card.leanY += (ny - card.leanY) * ease;

        const lying = 1 - x;
        const rx = angle * lying - card.leanY * 5;
        const ry = side * 10 * lying + card.leanX * 6;
        const rz = side * -3 * lying;
        const ty = h * 0.35 * clamp(lying);
        card.element.style.transform = `translateY(${ty.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
        card.element.style.filter = `brightness(${(1 - dim * (1 - clamp(x))).toFixed(3)})`;
      }
      grid.style.setProperty("--rise", rise.toFixed(3));
      if (moving) wake();
    };

    function wake() {
      if (visible) frame.update(update);
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = event;
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        wake();
      },
      { rootMargin: "200px" }
    );
    const layout = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === grid)) measure();
      wake();
    });
    layout.observe(grid);
    layout.observe(document.body);
    visibility.observe(grid);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    grid.addEventListener("pointermove", onMove);
    grid.addEventListener("pointerleave", onLeave);

    return () => {
      cancelFrame(update);
      visibility.disconnect();
      layout.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      grid.removeEventListener("pointermove", onMove);
      grid.removeEventListener("pointerleave", onLeave);
      grid.style.removeProperty("--rise");
      grid.style.removeProperty("perspective");
      for (const { element } of cards) {
        element.style.removeProperty("transform");
        element.style.removeProperty("filter");
      }
    };
  }, [reducedMotion]);

  return ref;
}
