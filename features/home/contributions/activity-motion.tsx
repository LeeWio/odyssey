"use client";

import { useElementSize } from "@mantine/hooks";
import { AnimatePresence, motion, useIsPresent, usePresenceData } from "motion/react";
import { createContext, useContext, type ReactNode } from "react";
import { pageEaseIn, pageEaseOut, sectionPresence } from "@/lib/motion";

export const ActivityReducedMotion = createContext(true);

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
  const reduced = useContext(ActivityReducedMotion);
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
  const reduced = useContext(ActivityReducedMotion);
  const { ref, height } = useElementSize();
  // Preserve the last measured height during a request so a skeleton never moves the page twice.
  return (
    <motion.div
      className="relative overflow-clip"
      initial={false}
      animate={{ height: reduced || !height ? "auto" : height }}
      transition={{ duration: reduced ? 0 : 0.28, ease: pageEaseOut }}
      aria-busy={props.loading}
    >
      <div ref={reduced || props.loading ? undefined : ref}>
        <ActivitySwap {...props} />
      </div>
    </motion.div>
  );
}
