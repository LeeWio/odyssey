"use client";

import { createContext, useCallback, useState, type ReactNode } from "react";

// Keep the same artwork source across the capsule and control center.
export const CoverContext = createContext<{
  attempts: Map<string, number>;
  retry: (cover: string, attempt: number) => void;
} | null>(null);

export function TrackCoverProvider({ children }: { children: ReactNode }) {
  const [attempts, setAttempts] = useState(() => new Map<string, number>());
  const retry = useCallback((cover: string, attempt: number) => {
    setAttempts((prev) => {
      if ((prev.get(cover) ?? 0) !== attempt) return prev;
      return new Map(prev).set(cover, attempt + 1);
    });
  }, []);

  return <CoverContext.Provider value={{ attempts, retry }}>{children}</CoverContext.Provider>;
}
