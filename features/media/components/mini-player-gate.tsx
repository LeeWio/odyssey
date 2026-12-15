"use client";

import { useHotkeys } from "@mantine/hooks";
import dynamic from "next/dynamic";
import { useState } from "react";
import { selectIsMiniPlayerOpen, toggleMiniPlayer } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

const MiniPlayer = dynamic(() => import("./mini-player").then((mod) => mod.MiniPlayer), {
  ssr: false,
});

/**
 * Keep MiniPlayer off the initial app bundle until first open.
 * Latch once opened so Sheet close animations still run.
 */
export function MiniPlayerGate() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(selectIsMiniPlayerOpen);
  const [loaded, setLoaded] = useState(false);

  useHotkeys(
    [
      [
        "mod+alt+m",
        (event) => {
          if (!event.repeat && !event.isComposing) dispatch(toggleMiniPlayer());
        },
        { preventDefault: true, usePhysicalKeys: true },
      ],
    ],
    [],
    true
  );

  if (isOpen && !loaded) {
    setLoaded(true);
  }

  if (!loaded) return null;
  return <MiniPlayer />;
}
