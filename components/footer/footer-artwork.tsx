"use client";

import { Button } from "@heroui/react";
import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  type AnimationPlaybackControls,
} from "motion/react";
import { useCallback, useEffect, useId, useRef, type RefObject } from "react";
import { Pushpin } from "./pushpin";
import {
  easeInOut,
  easeTear,
  flapOpen,
  flapPoly,
  FLAPS,
  introYs,
  makeTear,
  morphYs,
  polyD,
  sheetD,
  START,
  XS,
  type Tear,
} from "./tear-geometry";

const initialSeed = 23;
const initialTear = makeTear(initialSeed);
const wholeSheet = initialTear.ys.map(() => START);
const flapSlots = Array.from({ length: FLAPS * 2 }, (_, index) => index);

// Motion animates the timeline and pin transforms. SVG path attributes are drawn directly
// because every point of the paper edge and its folds has a different animation delay.
export function FooterArtwork({
  rootRef,
  inView,
  reduced,
  pinLabel,
}: {
  rootRef: RefObject<HTMLElement | null>;
  inView: boolean;
  reduced: boolean;
  pinLabel: string;
}) {
  const id = `footer-${useId().replace(/[^\w-]/g, "")}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const sheetRef = useRef<SVGPathElement>(null);
  const rimRef = useRef<SVGPathElement>(null);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const gradients = useRef<(SVGLinearGradientElement | null)[]>([]);
  const animation = useRef<AnimationPlaybackControls | null>(null);
  const hasPlayed = useRef(false);
  const repinning = useRef(false);
  const scene = useRef({
    size: { width: 1600, height: 1040 },
    seed: initialSeed,
    tear: initialTear,
    previous: null as Tear | null,
    progress: 0,
    phase: "waiting" as "waiting" | "intro" | "rest" | "repin",
    pointer: null as { x: number; y: number } | null,
    lift: Array<number>(FLAPS).fill(0),
    frame: 0,
  });
  const drop = useMotionValue(0);
  const liftPin = useMotionValue(0);
  const turn = useMotionValue(0);
  const scale = useMotionValue(1);
  const pinOpacity = useMotionValue(0);
  const shadowOpacity = useMotionValue(0);
  const impact = useMotionValue(0);
  const tilt = useSpring(5, { stiffness: 135, damping: 22 });

  const paint = useCallback(function paint() {
    const surface = scene.current;
    surface.frame = 0;
    const { tear, previous, phase, progress, size, pointer, lift } = surface;
    if (svgRef.current?.dataset.tearPhase !== phase && svgRef.current) {
      svgRef.current.dataset.tearPhase = phase;
    }
    const { width, height } = size;
    const ridge =
      phase === "waiting"
        ? wholeSheet
        : phase === "intro"
          ? introYs(tear, progress)
          : phase === "repin" && previous
            ? morphYs(previous.ys, tear, progress)
            : tear.ys;
    const compact = width <= 620;
    const ys = compact
      ? ridge.map((y, index) =>
          Math.max(y, 0.44 + 0.17 * Math.min(1, Math.abs(XS[index] - 0.5) * 4.15))
        )
      : ridge;
    sheetRef.current?.setAttribute("d", sheetD(ys, width, height, tear.rim));
    rimRef.current?.setAttribute("d", sheetD(ys, width, height));

    let settling = false;
    flapSlots.forEach((index) => {
      const old = index >= FLAPS;
      const flap = (old ? previous : tear)?.flaps[index % FLAPS];
      const path = paths.current[index];
      const gradient = gradients.current[index];
      if (!path || !gradient) return;
      let open =
        phase === "waiting"
          ? 0
          : old
            ? phase === "repin"
              ? 1 - easeInOut(progress / 0.35)
              : 0
            : phase === "repin"
              ? easeTear((progress - 0.5) / 0.5)
              : phase === "intro" && flap
                ? flapOpen(tear, flap, progress)
                : 1;
      if (!flap || open < 0.01) {
        path.removeAttribute("d");
        return;
      }
      const end = flap.at + flap.span;
      const x = ((XS[flap.at] + XS[end]) / 2) * width;
      const y = ((ys[flap.at] + ys[end]) / 2) * height;
      if (!old) {
        const target = pointer
          ? Math.max(0, 1 - Math.hypot(pointer.x - x, pointer.y - y) / (0.2 * Math.max(width, 520)))
          : 0;
        lift[index] += (target - lift[index]) * 0.14;
        settling ||= Math.abs(target - lift[index]) > 0.003;
        open *= 1 + 0.32 * lift[index];
      }
      const points = flapPoly(ys, flap, width, height, compact ? open * 0.6 : open);
      const [tipX, tipY] = points[flap.span + 3];
      path.setAttribute("d", polyD(points));
      gradient.setAttribute("x1", String(x));
      gradient.setAttribute("y1", String(y));
      gradient.setAttribute("x2", String(tipX));
      gradient.setAttribute("y2", String(tipY));
    });
    if (settling) surface.frame = requestAnimationFrame(paint);
  }, []);

  const schedulePaint = useCallback(() => {
    if (!scene.current.frame) scene.current.frame = requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;

    const surface = scene.current;
    const resize = new ResizeObserver(() => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      surface.size = { width, height };
      svgRef.current?.setAttribute("viewBox", `0 0 ${width} ${height}`);
      schedulePaint();
    });
    resize.observe(element);

    const followPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reduced || surface.phase === "waiting") return;
      const { left, top, width } = element.getBoundingClientRect();
      const x = event.clientX - left;
      surface.pointer = { x, y: event.clientY - top };
      tilt.set(5 + (x / width - 0.5) * 18);
      schedulePaint();
    };
    const resetPointer = () => {
      surface.pointer = null;
      tilt.set(5);
      schedulePaint();
    };
    if (!reduced) {
      element.addEventListener("pointermove", followPointer);
      element.addEventListener("pointerleave", resetPointer);
    } else {
      surface.pointer = null;
      surface.lift.fill(0);
      tilt.jump(5);
    }

    return () => {
      resize.disconnect();
      element.removeEventListener("pointermove", followPointer);
      element.removeEventListener("pointerleave", resetPointer);
      cancelAnimationFrame(surface.frame);
      surface.frame = 0;
    };
  }, [reduced, rootRef, schedulePaint, tilt]);

  useEffect(() => {
    if (!inView) return;
    const surface = scene.current;
    const settle = () => {
      surface.phase = "rest";
      surface.progress = 1;
      drop.set(0);
      liftPin.set(0);
      turn.set(0);
      scale.set(1);
      pinOpacity.set(1);
      shadowOpacity.set(1);
      impact.set(0);
      schedulePaint();
    };

    if (reduced || hasPlayed.current) {
      hasPlayed.current = true;
      settle();
    } else {
      hasPlayed.current = true;
      surface.phase = "intro";
      animation.current = animate(0, 2.69, {
        duration: 2.69,
        ease: "linear",
        onUpdate: (time) => {
          const fall = Math.max(0, Math.min(1, (time - 0.54) / 0.62));
          drop.set(-0.62 * surface.size.height * (1 - fall ** 3));
          turn.set(-28 * (1 - fall));
          scale.set(1 + 0.5 * (1 - fall));
          pinOpacity.set(Math.min(1, fall * 5));
          shadowOpacity.set(fall ** 3);
          const hit = Math.max(0, Math.min(1, (time - 1.14) / 0.32));
          impact.set(Math.sin(hit * Math.PI * 2) * (1 - hit) * 3);
          surface.progress = Math.max(0, (time - 1.14) / 1.55);
          if (time >= 1.14) schedulePaint();
        },
        onComplete: settle,
      });
    }

    return () => {
      animation.current?.stop();
      repinning.current = false;
    };
  }, [
    inView,
    reduced,
    drop,
    liftPin,
    turn,
    scale,
    pinOpacity,
    shadowOpacity,
    impact,
    schedulePaint,
  ]);

  const repin = () => {
    if (repinning.current) return;
    const surface = scene.current;
    animation.current?.stop();
    surface.previous = surface.tear;
    surface.tear = makeTear(++surface.seed);
    surface.progress = reduced ? 1 : 0;
    surface.phase = reduced ? "rest" : "repin";
    drop.set(0);
    scale.set(1);
    pinOpacity.set(1);
    shadowOpacity.set(1);
    impact.set(0);
    schedulePaint();
    if (reduced) return;

    repinning.current = true;
    animation.current = animate(0, 1.7, {
      duration: 1.7,
      ease: "linear",
      onUpdate: (time) => {
        const up = 1 - easeInOut(Math.min(time / 0.3, 1));
        const down = easeInOut((time - 1.28) / 0.42);
        const raised = Math.max(0, 1 - up - down);
        liftPin.set(-22 * raised);
        turn.set(-10 * raised);
        shadowOpacity.set(1 - 0.45 * raised);
        surface.progress = Math.max(0, Math.min(1, (time - 0.3) / 1.15));
        schedulePaint();
      },
      onComplete: () => {
        surface.phase = "rest";
        surface.previous = null;
        repinning.current = false;
        schedulePaint();
      },
    });
  };

  return (
    <>
      <svg
        ref={svgRef}
        data-tear-phase="waiting"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block size-full"
        preserveAspectRatio="none"
        viewBox="0 0 1600 1040"
      >
        <defs>
          <radialGradient id={`${id}-paper`} cx=".5" cy=".78" r=".75">
            <stop offset=".45" stopColor="var(--white)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--black)" stopOpacity=".07" />
          </radialGradient>
          <linearGradient id={`${id}-poster`} x1="0" y1="0" x2=".35" y2="1">
            <stop offset="0" stopColor="var(--white)" stopOpacity=".045" />
            <stop offset=".55" stopColor="var(--white)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--black)" stopOpacity=".075" />
          </linearGradient>
          <pattern id={`${id}-grain`} width="160" height="160" patternUnits="userSpaceOnUse">
            <image href="/footer-grain.png" width="160" height="160" />
          </pattern>
          <filter id={`${id}-shadow`} x="-5%" y="-5%" width="110%" height="120%">
            <feDropShadow
              dx="0"
              dy="5"
              stdDeviation="6"
              floodColor="var(--black)"
              floodOpacity=".35"
            />
          </filter>
          <filter id={`${id}-flap-shadow`} x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow
              dx="-2"
              dy="4"
              stdDeviation="5"
              floodColor="var(--black)"
              floodOpacity=".26"
            />
          </filter>
          {flapSlots.map((index) => (
            <linearGradient
              key={index}
              id={`${id}-flap-${index}`}
              ref={(element) => {
                gradients.current[index] = element;
              }}
              gradientUnits="userSpaceOnUse"
            >
              <stop
                offset="0"
                stopColor="color-mix(in oklab, var(--background), var(--black) 28%)"
              />
              <stop offset=".5" stopColor="var(--background)" />
              <stop
                offset="1"
                stopColor="color-mix(in oklab, var(--background), var(--white) 28%)"
              />
            </linearGradient>
          ))}
          <path
            id={`${id}-sheet`}
            data-footer-ridge=""
            ref={sheetRef}
            d={sheetD(wholeSheet, 1600, 1040)}
          />
        </defs>
        {/* Glass surfaces are translucent. The footer's background backs the paper. */}
        <rect data-footer-paper="" width="100%" height="100%" fill="var(--surface)" />
        <rect
          width="100%"
          height="100%"
          fill={`url(#${id}-paper)`}
          className="mix-blend-multiply"
        />
        <rect width="100%" height="100%" fill={`url(#${id}-grain)`} opacity=".067" />
        <motion.g style={{ y: impact }}>
          <g filter={`url(#${id}-shadow)`}>
            <path
              ref={rimRef}
              d={sheetD(wholeSheet, 1600, 1040)}
              fill="color-mix(in oklab, var(--background), var(--white) 24%)"
            />
            <use data-footer-poster="" href={`#${id}-sheet`} fill="var(--accent)" />
          </g>
          <use href={`#${id}-sheet`} fill={`url(#${id}-poster)`} />
          <use href={`#${id}-sheet`} fill={`url(#${id}-grain)`} opacity=".071" />
        </motion.g>
        <g filter={`url(#${id}-flap-shadow)`}>
          {flapSlots.map((index) => (
            <path
              key={index}
              ref={(element) => {
                paths.current[index] = element;
              }}
              fill={`url(#${id}-flap-${index})`}
            />
          ))}
        </g>
      </svg>
      <Button
        aria-label={pinLabel}
        data-footer-pin=""
        type="button"
        variant="ghost"
        isIconOnly
        onPress={repin}
        className="group/pin text-surface-foreground absolute top-[64%] left-1/2 z-30 h-[max(92px,18cqmin)] w-[max(46px,9cqmin)] -translate-x-1/2 -translate-y-full touch-manipulation overflow-visible rounded-lg bg-transparent p-0 hover:bg-transparent data-[pressed=true]:bg-transparent @max-[620px]:top-[66%] [&_svg]:m-0 [&_svg]:size-full"
      >
        <motion.span
          aria-hidden="true"
          style={{ opacity: shadowOpacity }}
          className="pointer-events-none absolute right-1/2 bottom-[1%] h-[24%] w-[150%] origin-right rotate-[16deg] before:absolute before:top-1/2 before:right-0 before:h-[24%] before:w-full before:-translate-y-1/2 before:rounded-[100%] before:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--black)_26%,transparent)_60%,color-mix(in_srgb,var(--black)_42%,transparent))] before:blur-[2px] after:absolute after:top-1/2 after:-left-[6%] after:h-full after:w-[60%] after:-translate-y-1/2 after:rounded-[100%] after:bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--black)_22%,transparent),transparent)] after:blur-[3px]"
        />
        <motion.span
          aria-hidden="true"
          style={{ y: drop, rotate: tilt, scale, opacity: pinOpacity }}
          className="pointer-events-none absolute inset-0 origin-bottom"
        >
          <motion.span
            style={{ y: liftPin, rotate: turn }}
            className="absolute inset-0 origin-bottom"
          >
            <span className="absolute inset-0 motion-safe:transition-transform motion-safe:group-hover/pin:-translate-y-[3%]">
              <Pushpin id={id} />
            </span>
          </motion.span>
        </motion.span>
      </Button>
    </>
  );
}
