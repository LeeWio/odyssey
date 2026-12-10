import { READING_JUMP_EVENT, readingScrollOffset } from "@/lib/reading-scroll";
import { readingRevealProfiles } from "./reading-reveal-keyframes";

// A rendered document block owns its whole surface, including extension chrome.
// Lists keep their item-by-item rhythm and aligned images reveal the figure.
function readingUnits(root: HTMLElement) {
  const blocks = root.querySelectorAll<HTMLElement>(
    ":scope > :not(script, style, link, template, [hidden], p:empty)"
  );
  return Array.from(blocks).flatMap((block) => {
    if (block.matches("ul, ol"))
      return Array.from(block.querySelectorAll<HTMLElement>(":scope > li"));
    return [block.querySelector<HTMLElement>(":scope > figure:only-child") ?? block];
  });
}

const PENDING = "data-reading-pending";
const REVEAL_GAP_MS = 90;
const VISIBLE_REVEAL_WINDOW_MS = 270;
const SCROLL_REVEAL_GAP_MS = 34;
const SCROLL_REVEAL_WINDOW_MS = 68;
// Leave room for the first line to move up into view even if scrolling stops here.
const REVEAL_INSET_PX = 16;

export function bindReadingMotion(root: HTMLElement, opening: boolean) {
  if (!("IntersectionObserver" in window) || typeof root.animate !== "function") return;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches) return;

  const units = readingUnits(root);
  if (!units.length) return;

  const profiles = readingRevealProfiles();
  const running = new Map<HTMLElement, Animation>();
  let pressed: { id: number; element: HTMLElement; animation: Animation } | undefined;
  let releaseFrame: number | undefined;
  const revealOpening = opening && !root.contains(document.activeElement);
  let openingTop = revealOpening ? readingScrollOffset() : undefined;
  let openingGap: number | undefined;
  let nextOpeningStart = 0;
  let lastScrollStart = 0;
  let cursor = 0;
  let observed: HTMLElement | undefined;
  let frame: number | undefined;
  let staggerTimer: number | undefined;

  // Catch layout changes that bring a block into view while the reader is stationary.
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some(({ target, isIntersecting }) => target === observed && isIntersecting)) {
        schedule();
      }
    },
    { rootMargin: `0px 0px -${REVEAL_INSET_PX}px 0px` }
  );

  function watch(element?: HTMLElement) {
    if (element === observed) return;
    if (observed) observer.unobserve(observed);
    observed = element;
    if (observed) observer.observe(observed);
  }

  function firstBeyond(limit: number) {
    let index = cursor;
    while (units[index] && units[index]!.getBoundingClientRect().top <= limit) index += 1;
    return index;
  }

  function showThrough(end: number) {
    while (cursor < end) units[cursor++]!.removeAttribute(PENDING);
  }

  function schedule() {
    if (cursor === units.length) return;
    window.clearTimeout(staggerTimer);
    staggerTimer = undefined;
    frame ??= requestAnimationFrame(() => {
      frame = undefined;
      advance();
    });
  }

  function play(element: HTMLElement, tall: boolean, delay: number, timelineTime?: number) {
    const { duration, keyframes } = tall
      ? profiles.tall
      : element.matches("figure")
        ? profiles.image
        : profiles.text;
    const animation = element.animate(keyframes, { duration, delay, fill: "both" });
    if (timelineTime !== undefined) animation.startTime = timelineTime;
    running.set(element, animation);
    animation.onfinish = () => {
      running.delete(element);
      animation.cancel();
    };
  }

  function advance() {
    if (openingTop !== undefined && readingScrollOffset() !== openingTop) openingTop = undefined;
    const staggerOpening = openingTop !== undefined;
    const viewportHeight = window.innerHeight;
    const limit = viewportHeight - (staggerOpening ? 0 : REVEAL_INSET_PX);
    const ready: Array<{ index: number; tall: boolean }> = [];
    let end = cursor;
    for (; end < units.length; end += 1) {
      const rect = units[end]!.getBoundingClientRect();
      if (rect.top > limit || rect.top >= viewportHeight) break;
      if (rect.width && rect.height && rect.bottom > 0) {
        ready.push({ index: end, tall: rect.height > viewportHeight * 2 });
      }
    }

    const now = performance.now();
    if (staggerOpening && openingGap === undefined) {
      openingGap =
        openingTop === 0
          ? REVEAL_GAP_MS
          : Math.min(REVEAL_GAP_MS, VISIBLE_REVEAL_WINDOW_MS / Math.max(1, ready.length - 1));
      nextOpeningStart = now;
    }

    // Anchor native delays to the same frame clock across batches. Letting each
    // animation resolve its own start can reorder nearby reveals after a slow frame.
    const timelineTime = document.timeline.currentTime;
    const frameTime =
      !staggerOpening && typeof timelineTime === "number" ? timelineTime : undefined;
    const scrollNow = frameTime ?? now;
    const scrollStart = Math.max(scrollNow, lastScrollStart);
    const joinsPendingBatch = scrollStart > scrollNow;
    const scrollGap = Math.min(
      SCROLL_REVEAL_GAP_MS,
      (scrollNow + SCROLL_REVEAL_WINDOW_MS - scrollStart) /
        Math.max(1, ready.length - (joinsPendingBatch ? 0 : 1))
    );
    let nextScrollStart = scrollStart + (joinsPendingBatch ? scrollGap : 0);
    for (const { index, tall } of ready) {
      if (staggerOpening && now < nextOpeningStart) {
        showThrough(index);
        staggerTimer = window.setTimeout(schedule, nextOpeningStart - now);
        return;
      }
      showThrough(index + 1);
      play(units[index]!, tall, staggerOpening ? 0 : nextScrollStart - scrollNow, frameTime);
      if (staggerOpening) {
        nextOpeningStart = (openingTop === 0 ? now : nextOpeningStart) + openingGap!;
      } else {
        lastScrollStart = nextScrollStart;
        nextScrollStart += scrollGap;
      }
    }
    showThrough(end);
    openingTop = undefined;
    watch(units[cursor]);
  }

  function cancelRunning(except?: HTMLElement) {
    for (const [element, animation] of running) {
      if (element === except) continue;
      animation.cancel();
      running.delete(element);
    }
  }

  function settleThrough(limit: number, except?: HTMLElement) {
    window.clearTimeout(staggerTimer);
    staggerTimer = undefined;
    openingTop = undefined;
    lastScrollStart = 0;
    cancelRunning(except);
    showThrough(firstBeyond(limit));
    watch(units[cursor]);
  }

  function onHashChange() {
    settleThrough(window.innerHeight);
  }

  function onFocus(event: FocusEvent) {
    if (!(event.target instanceof Element)) return;
    const unit = event.target.closest(`[${PENDING}]`);
    const held = pressed?.element.contains(event.target) ? pressed.element : undefined;
    settleThrough(Math.max(window.innerHeight, unit?.getBoundingClientRect().top ?? 0), held);
  }

  function onPointerDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Node)) return;
    releasePointer();
    for (const [element, animation] of running) {
      const time = animation.currentTime;
      if (!element.contains(event.target) || time === null) continue;
      // Seeking pins the current frame immediately; pause alone can take effect
      // on the next frame. Focus from this press must keep the control in place.
      animation.pause();
      animation.currentTime = time;
      pressed = { id: event.pointerId, element, animation };
      break;
    }
  }

  function releasePointer() {
    if (releaseFrame !== undefined) cancelAnimationFrame(releaseFrame);
    releaseFrame = undefined;
    if (pressed?.animation.playState === "paused") pressed.animation.play();
    pressed = undefined;
  }

  function onPointerEnd(event: PointerEvent) {
    // Click follows pointerup. Leave the target stationary through its dispatch.
    if (event.pointerId === pressed?.id) releaseFrame = requestAnimationFrame(releasePointer);
  }

  function onReadingJump(event: CustomEvent<number>) {
    settleThrough(window.innerHeight + event.detail - readingScrollOffset());
  }

  function dispose() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    if (releaseFrame !== undefined) cancelAnimationFrame(releaseFrame);
    window.clearTimeout(staggerTimer);
    watch();
    observer.disconnect();
    cancelRunning();
    pressed = undefined;
    showThrough(units.length);
    root.removeEventListener("focusin", onFocus);
    root.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("pointerup", onPointerEnd, true);
    window.removeEventListener("pointercancel", onPointerEnd, true);
    window.removeEventListener("blur", releasePointer);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("hashchange", onHashChange);
    window.removeEventListener(READING_JUMP_EVENT, onReadingJump);
    window.removeEventListener("resize", schedule);
    preference.removeEventListener("change", onPreference);
  }

  function onPreference() {
    if (preference.matches) dispose();
  }

  if (revealOpening) {
    while (units[cursor] && units[cursor]!.getBoundingClientRect().bottom <= 0) cursor += 1;
  } else {
    // A timed-out or interrupted startup leaves already painted content readable.
    cursor = firstBeyond(window.innerHeight);
  }
  for (let index = cursor; index < units.length; index += 1) {
    units[index]!.setAttribute(PENDING, "");
  }
  if (revealOpening) advance();
  else watch(units[cursor]);

  root.addEventListener("focusin", onFocus);
  root.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
  window.addEventListener("pointerup", onPointerEnd, { capture: true, passive: true });
  window.addEventListener("pointercancel", onPointerEnd, { capture: true, passive: true });
  window.addEventListener("blur", releasePointer);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("hashchange", onHashChange);
  window.addEventListener(READING_JUMP_EVENT, onReadingJump);
  window.addEventListener("resize", schedule, { passive: true });
  preference.addEventListener("change", onPreference);
  return dispose;
}
