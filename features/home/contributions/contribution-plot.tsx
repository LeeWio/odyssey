"use client";

import { ChartTooltip } from "@heroui-pro/react/chart-tooltip";
import {
  animate,
  AnimatePresence,
  cancelFrame,
  frame,
  motion,
  useInView,
  useMotionValue,
  useSpring,
} from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { pageEaseOut, pageEaseIn } from "@/lib/motion";
import { ActivityReducedMotion } from "./activity-motion";
import type { Day, Range } from "./calendar";
import { calendarColors, drawCalendar, type CalendarTiles } from "./draw-calendar";

const tooltipSpring = { stiffness: 950, damping: 44, mass: 0.5 };

type PlotProps = {
  days: Day[];
  width: number;
  skyline: boolean;
  highlight?: Range;
  month: string;
  onMonthChange: (month: string) => void;
};

// Interpolate from the last painted emphasis, even when the previous selection is still fading.
function useEmphasis(
  monthKeys: string[],
  month: string,
  highlight: Range | undefined,
  inspecting: boolean,
  reduced: boolean
) {
  const target = useMemo(() => {
    const historical = month !== monthKeys.at(-1);
    return {
      week: Math.ceil(Math.max(0, monthKeys.indexOf(month)) / 7),
      opacity: monthKeys.map<number>((key, index) => {
        if (highlight && (index < highlight.start || index >= highlight.start + highlight.length))
          return 0.15;
        if (!highlight && historical && key !== month) return 0.4;
        return inspecting ? 0.82 : 1;
      }),
    };
  }, [monthKeys, month, highlight, inspecting]);
  const emphasis = useMotionValue(target);
  useLayoutEffect(() => {
    const from = emphasis.get();
    if (from === target) return;
    if (reduced) {
      emphasis.set(target);
      return;
    }
    const tween = animate(0, 1, {
      duration: from.week === target.week ? 0.14 : 0.24,
      ease: pageEaseOut,
      onUpdate: (t) =>
        emphasis.set({
          week: from.week + (target.week - from.week) * t,
          opacity: from.opacity.map((value, i) => value + (target.opacity[i] - value) * t),
        }),
    });
    return () => tween.stop();
  }, [emphasis, target, reduced]);
  return emphasis;
}

export function ContributionPlot({
  days,
  width,
  skyline,
  highlight,
  month,
  onMonthChange,
}: PlotProps) {
  const instructionsId = useId();
  const locale = useLocale();
  const t = useTranslations("Home.lately.contributions");
  const reduce = useContext(ActivityReducedMotion);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const tipX = useSpring(0, tooltipSpring);
  const tipY = useSpring(0, tooltipSpring);
  const targets = useRef<CalendarTiles>({ tiles: [], labels: [] });
  const drag = useRef<{ id: number; x: number; angle: number; moved: boolean } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const progress = useMotionValue(skyline ? 1 : 0);
  const yaw = useMotionValue(0);
  const visible = useInView(canvas, { once: true, amount: 0.05 });
  const reveal = useMotionValue(reduce ? 1 : 0);
  const labels = useMemo(() => {
    const formatter = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    const month = formatter({ month: "short" });
    const weekday = formatter({ weekday: "short" });
    return {
      monthKeys: days.map((day) => day.date.toISOString().slice(0, 7)),
      months: Array.from({ length: 12 }, (_, i) =>
        month.format(Date.UTC(days[0].date.getUTCFullYear(), i, 1))
      ),
      weekdays: days.slice(0, 7).map((day) => weekday.format(day.date)),
      date: formatter({ weekday: "short", month: "short", day: "numeric", year: "numeric" }),
    };
  }, [days, locale]);

  const emphasis = useEmphasis(labels.monthKeys, month, highlight, selected !== null, reduce);

  useEffect(() => {
    if (reduce) {
      reveal.set(1);
      return;
    }
    if (!visible || reveal.get() === 1) return;
    const entrance = animate(reveal, 1, { duration: 0.46, ease: "linear" });
    return () => entrance.stop();
  }, [reduce, reveal, visible]);

  useEffect(() => {
    const target = skyline ? 1 : 0;
    if (reduce) {
      progress.set(target);
      if (!skyline) yaw.set(0);
      return;
    }
    if (progress.get() === target && (skyline || !yaw.get())) return;
    // Projection and column growth already ease their inputs. Keep a reversal proportional.
    const duration = Math.max(0.12, Math.abs(target - progress.get()) * (skyline ? 0.9 : 0.65));
    const transition = animate(progress, target, { duration, ease: "linear" });
    const reset = !skyline && yaw.get() !== 0 && animate(yaw, 0, { duration, ease: "easeInOut" });
    return () => {
      transition.stop();
      if (reset) reset.stop();
    };
  }, [progress, yaw, skyline, reduce]);

  useLayoutEffect(() => {
    const node = canvas.current!;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const style = getComputedStyle(node);
    const readColors = () => calendarColors((name) => style.getPropertyValue("--" + name).trim());
    const plot = {
      days,
      width,
      selected,
      ...labels,
      month,
      font: style.fontFamily,
      colors: readColors(),
    };
    const draw = () => {
      targets.current = drawCalendar(
        ctx,
        { ...plot, reveal: reveal.get(), emphasis: emphasis.get() },
        progress.get(),
        yaw.get()
      );
      const tile = targets.current.tiles.find((tile) => tile.index === selected);
      const tip = tooltip.current;
      if (!tile || !tip) {
        anchor.current = null;
        return;
      }
      const x = Math.max(0, Math.min(width - tip.offsetWidth, tile.x - tip.offsetWidth / 2));
      const y = tile.y - tip.offsetHeight - 8;
      const previous = anchor.current;
      if (!reduce && previous?.x === x && previous.y === y) return;
      // Follow adjacent dates smoothly, but never sweep the tooltip across the chart on Home/End.
      if (reduce || !previous || Math.hypot(x - previous.x, y - previous.y) > 64) {
        tipX.jump(x);
        tipY.jump(y);
      } else {
        tipX.set(x);
        tipY.set(y);
      }
      anchor.current = { x, y };
    };
    draw();
    // Motion batches changes to the camera, reveal and selection into one canvas pass per frame.
    const schedule = () => frame.render(draw);
    const subscriptions = [progress, yaw, reveal, emphasis].map((value) =>
      value.on("change", schedule)
    );
    // Canvas pixels don't inherit updated semantic colors when ThemeRootSync switches variants.
    const observer = new MutationObserver(() => {
      plot.colors = readColors();
      draw();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => {
      subscriptions.forEach((unsubscribe) => unsubscribe());
      cancelFrame(draw);
      observer.disconnect();
    };
  }, [days, width, selected, emphasis, reveal, progress, yaw, labels, month, tipX, tipY, reduce]);

  function inspect(event: PointerEvent<HTMLCanvasElement>) {
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const contains = (target: { path: Path2D }) =>
      ctx.isPointInPath(target.path, event.clientX - left, event.clientY - top);
    const hit = targets.current.tiles.find(contains);
    setSelected(hit?.index ?? null);
    return hit ? labels.monthKeys[hit.index] : targets.current.labels.find(contains)?.month;
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (start && start.id === event.pointerId && skyline) {
      const dx = event.clientX - start.x;
      if (Math.abs(dx) > 3) start.moved = true;
      if (start.moved) {
        yaw.set(Math.max(-40, Math.min(40, start.angle + dx * 0.32)));
        setSelected(null);
      }
    } else if (event.pointerType === "mouse" || !skyline) inspect(event);
  }

  const last = days.length - 1;
  function onKeyDown(event: KeyboardEvent) {
    const index = selected ?? last;
    const positions: Record<string, number> = {
      ArrowLeft: index - 7,
      ArrowRight: index + 7,
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: last,
    };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onMonthChange(labels.monthKeys[index]);
      return;
    }
    if (event.key === "Escape") return setSelected(null);
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    setSelected(Math.max(0, Math.min(last, positions[event.key])));
  }

  const day = days[selected ?? last];
  const date = labels.date.format(day.date);
  return (
    <div className="relative">
      <span id={instructionsId} className="sr-only">
        {t("instructions")} {skyline && t("rotate")}
      </span>
      <canvas
        ref={canvas}
        role="slider"
        tabIndex={0}
        aria-label={t("title")}
        aria-describedby={instructionsId}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={selected ?? last}
        aria-valuetext={t("peakDate", { count: day.count, date })}
        className={`focus-visible:outline-focus block w-full touch-pan-y ${skyline ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
        onPointerDown={(event) => {
          if (!skyline) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, angle: yaw.get(), moved: false };
        }}
        onPointerMove={move}
        onPointerUp={(event) => {
          if (!drag.current?.moved) {
            const value = inspect(event);
            if (value) onMonthChange(value);
          }
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
          setSelected(null);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse" && !drag.current) setSelected(null);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setSelected(last);
        }}
        onBlur={() => setSelected(null)}
        onKeyDown={onKeyDown}
      />
      <AnimatePresence>
        {selected !== null && (
          <motion.div
            style={{ x: tipX, y: tipY }}
            initial={reduce ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduce ? 0 : 0.14, ease: pageEaseOut }}
            exit={{
              opacity: 0,
              scale: reduce ? 1 : 0.99,
              transition: { duration: reduce ? 0 : 0.09, ease: pageEaseIn },
            }}
            ref={tooltip}
            className="pointer-events-none absolute top-0 left-0 z-10 w-max"
            aria-hidden="true"
          >
            <ChartTooltip>
              <ChartTooltip.Header>{date}</ChartTooltip.Header>
              <ChartTooltip.Item>
                <ChartTooltip.Indicator color={calendarColors().levels[day.level]} />
                <ChartTooltip.Label>{t("count")}</ChartTooltip.Label>
                <ChartTooltip.Value>{day.count}</ChartTooltip.Value>
              </ChartTooltip.Item>
            </ChartTooltip>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
