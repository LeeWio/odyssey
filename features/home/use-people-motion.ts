"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, useGSAP);

// Leave a longer reading interval for “You can quote them…” without extending the page.
const cuts = [0, 0.12, 0.29, 0.46, 0.72, 0.88, 1];

function animateStory(track: HTMLElement) {
  const stage = track.querySelector<HTMLElement>("[data-scene]")!;
  const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-portrait]"));
  const captions = Array.from(stage.querySelectorAll<HTMLElement>("[data-caption]"));
  const counter = stage.querySelector("[data-counter]");
  const fill = stage.querySelector("[data-fill]");
  const lines = captions.map((caption) => caption.querySelectorAll("[data-lead], [data-line]"));
  let current = 0;
  const cut = gsap.timeline({ paused: true });

  function compose(index: number, instant: boolean) {
    const previous = current;
    const direction = index > previous ? 1 : -1;
    current = index;
    stage.dataset.scene = String(index + 1);
    // A new cut replaces the unfinished one, including its delayed lines.
    cut.pause().clear();
    cut.to(
      counter,
      { yPercent: (-100 * index) / cards.length, duration: 0.28, ease: "power3.out" },
      0
    );

    captions.forEach((caption, i) => {
      caption.style.pointerEvents = i === index ? "" : "none";
      if (i === index) {
        gsap.set(caption, { opacity: 1, y: 0 });
        cut.fromTo(
          lines[i],
          {
            yPercent: (_, line: HTMLElement) =>
              direction * (line.hasAttribute("data-lead") ? 15 : 88),
            opacity: 0,
          },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.36,
            stagger: 0.045,
            ease: "power3.out",
          },
          0.085
        );
      } else if (i === previous) {
        cut.to(caption, { y: -12 * direction, opacity: 0, duration: 0.1, ease: "power1.in" }, 0);
      } else {
        gsap.set(caption, { opacity: 0 });
      }
    });

    cards.forEach((card, i) => {
      const depth = i - index;
      const leaving = depth < 0;
      const hidden = leaving || depth > 2;
      const pose = {
        // Lift the print from its bottom edge so two faces never dissolve into one another.
        clipPath: leaving ? "inset(-15% -15% 115% -15%)" : "inset(-15% -15% -15% -15%)",
        xPercent: leaving ? 6 : depth === 1 ? 5 : 0,
        yPercent: leaving ? -12 : depth === 2 ? 2 : 0,
        rotation: leaving ? 5 : depth === 0 ? (i % 2 ? 3 : -3) : depth === 1 ? 9 : -9,
        scale: depth === 0 ? 1 : 0.94,
        opacity: depth > 2 ? 0 : 1,
      };
      if (hidden && i !== previous) gsap.set(card, pose);
      else cut.to(card, { ...pose, duration: leaving ? 0.32 : 0.46, ease: "power2.out" }, 0);
    });
    if (instant) cut.progress(1);
    else cut.restart();
  }

  gsap.set(cards, { zIndex: (i) => cards.length - i, transformOrigin: "50% 80%" });
  compose(0, true);
  const sync = ({ progress }: ScrollTrigger) => {
    // A small dead band keeps trackpad jitter from replaying a transition.
    if (progress >= cuts[current] - 0.008 && progress < cuts[current + 1] + 0.008) return;
    const next = cuts.findLastIndex((start) => progress >= start);
    const index = Math.min(next, cards.length - 1);
    compose(index, Math.abs(index - current) > 1);
  };
  // The slow push-in follows the wheel. A caption always finishes revealing when scrolling stops.
  gsap.set(fill, { scaleX: 0 });
  const reel = gsap.timeline({
    scrollTrigger: {
      trigger: track,
      start: "top top",
      end: () => "+=" + (track.clientHeight - stage.offsetHeight),
      scrub: 0.15,
      onUpdate: sync,
      onRefresh: sync,
    },
  });
  cards.forEach((card, i) => {
    const duration = cuts[i + 1] - cuts[i];
    reel.fromTo(
      card.querySelector("img"),
      { scale: 1 },
      { scale: 1.055, duration, ease: "sine.inOut" },
      cuts[i]
    );
    reel.fromTo(
      fill,
      { scaleX: i / cards.length },
      { scaleX: (i + 1) / cards.length, duration, ease: "none", immediateRender: false },
      cuts[i]
    );
  });
  return reel.scrollTrigger!;
}

export function usePeopleMotion(animated: boolean) {
  const quote = useRef<HTMLQuoteElement>(null);
  useGSAP(
    () => {
      const root = quote.current;
      if (!root || !animated) return;
      const triggers: ScrollTrigger[] = [];
      root.querySelectorAll("[data-cutout]").forEach((slot, i) => {
        const turn = i === 0 ? 1 : -1;
        const photo = slot.firstElementChild!;
        const move = gsap.timeline({
          scrollTrigger: { trigger: slot, start: "top bottom", end: "bottom top", scrub: 0.16 },
        });
        move
          .fromTo(
            photo,
            { rotation: 14 * turn, scale: 0.8 },
            {
              rotation: -6 * turn,
              scale: 1,
              duration: 0.45,
              ease: "power2.out",
            }
          )
          .to(photo, { rotation: -12 * turn, scale: 0.93, duration: 0.55, ease: "power2.in" });
        move.fromTo(
          photo.firstElementChild,
          { yPercent: -5 },
          { yPercent: 5, duration: 1, ease: "sine.inOut" },
          0
        );
        triggers.push(move.scrollTrigger!);
      });
      triggers.push(animateStory(root.querySelector("[data-people-story]")!));
      // Trigger each line at its own baseline. Even a slow scroll gets the final beat.
      root.querySelectorAll("[data-ending-line]").forEach((line, i) => {
        const ending = gsap.from(line, {
          y: i ? 30 : 16,
          opacity: 0,
          duration: 0.48,
          delay: i * 0.045,
          ease: "power3.out",
          scrollTrigger: { trigger: line, start: "top 94%", toggleActions: "play none none reset" },
        });
        triggers.push(ending.scrollTrigger!);
      });

      // Homepage content above the quote can finish loading after the first measurement.
      const resize = new ResizeObserver(() => triggers.forEach((trigger) => trigger.refresh()));
      resize.observe(document.body);
      resize.observe(root);
      return () => resize.disconnect();
    },
    { scope: quote, dependencies: [animated], revertOnUpdate: true }
  );
  return quote;
}
