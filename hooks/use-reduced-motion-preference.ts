"use client";

import { useMediaQuery } from "@mantine/hooks";

/**
 * Keep the first client render identical to SSR. Mantine otherwise reads
 * matchMedia during that render, so a motion-enabled browser hydrates the
 * hidden entrance while the server HTML is already visible.
 */
export function useReducedMotionPreference() {
  return useMediaQuery("(prefers-reduced-motion: reduce)", true, {
    getInitialValueInEffect: true,
  });
}
