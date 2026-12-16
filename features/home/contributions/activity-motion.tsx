"use client";

import { AnimatePresence, motion, useIsPresent, usePresenceData } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { pageEaseIn, pageEaseOut, sectionPresence } from "@/lib/motion";

export const ActivityReducedMotion = createContext(true);

// A streamed client boundary can hydrate after the parent has already read the
// live motion preference. Keep that first render still so it matches the HTML.
const subscribe = () => () => {};

export function useActivityReducedMotion() {
  const reduced = useContext(ActivityReducedMotion);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return !hydrated || reduced;
}

export function activityReveal(reduced: boolean, delay = 0, distance = 10) {
  return {
    ...sectionPresence(reduced, { delay, distance, amount: 0.05 }),
    animate: "hidden" as const,
  };
}

type SwapProps = {
  children: ReactNode;
  state: string;
  direction?: number;
  loading?: boolean;
};

// Only the live panel participates in measurement, focus order and screen reader output.
function Panel({ children, loading }: Pick<SwapProps, "children" | "loading">) {
  const present = useIsPresent();
  const reduced = useActivityReducedMotion();
  const direction = Number(usePresenceData() ?? 0);
  const travel = loading || reduced ? 0 : direction;
  return (
    <motion.div
      className={present ? "min-w-0" : "pointer-events-none absolute inset-x-0 top-0"}
      inert={!present}
      aria-hidden={present ? undefined : true}
      initial={reduced ? false : { opacity: 0, x: travel * 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={
        reduced
          ? { duration: 0 }
          : { duration: 0.2, delay: loading ? 0.12 : 0.07, ease: pageEaseOut }
      }
      exit={{
        opacity: 0,
        x: -travel * 8,
        transition: { duration: reduced ? 0 : 0.12, ease: pageEaseIn },
      }}
    >
      {children}
    </motion.div>
  );
}

export function ActivitySwap({ state, children, direction = 0, loading }: SwapProps) {
  return (
    <AnimatePresence initial={false} custom={direction}>
      <Panel key={state} loading={loading}>
        {children}
      </Panel>
    </AnimatePresence>
  );
}

export function TimelineTransition(props: SwapProps) {
  const reduced = useActivityReducedMotion();
  const [height, setHeight] = useState(0);
  // The server-rendered controls can be pressed before the first ResizeObserver callback.
  // Measure on attachment and keep the last content height while a month is pending.
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const update = () => setHeight(node.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <motion.div
      className="relative overflow-clip"
      initial={false}
      animate={{ height: height || "auto" }}
      transition={{ duration: reduced ? 0 : 0.28, ease: pageEaseOut }}
      aria-busy={props.loading}
    >
      <div ref={props.loading ? undefined : measure}>
        <ActivitySwap {...props} />
      </div>
    </motion.div>
  );
}
