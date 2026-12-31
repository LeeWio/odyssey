"use client";

import { createContext, type Dispatch, type SetStateAction } from "react";
import type { MotionValue } from "motion/react";

/** A page can host the existing audio controls in its own moving surface. */
export interface PlayerDock {
  element: HTMLElement;
  reveal: MotionValue<number>;
  expansion: MotionValue<number>;
  artworkOrigin: MotionValue<number>;
  playOrigin: MotionValue<number>;
}

export const RegisterPlayerDock = createContext<Dispatch<SetStateAction<PlayerDock | null>> | null>(
  null
);
export const ActivePlayerDock = createContext<PlayerDock | null>(null);
