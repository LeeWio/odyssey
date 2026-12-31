"use client";

import { useHotkeys } from "@mantine/hooks";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { ActivePlayerDock } from "../context/player-dock";
import { use, useState } from "react";
import { selectIsMiniPlayerOpen, toggleMiniPlayer } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

const MiniPlayer = dynamic(() => import("./mini-player").then((mod) => mod.MiniPlayer), {
  ssr: false,
});

/**
 * Outside a dock, keep MiniPlayer off the initial bundle until first open.
 * Latch once opened so Sheet close animations still run.
 */
export function MiniPlayerGate() {
  const dock = use(ActivePlayerDock);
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

  // Preload on readers so the first morph never waits for a second overlay.
  if (dock) return createPortal(<MiniPlayer dock={dock} />, dock.element);
  if (!loaded) return null;
  return <MiniPlayer />;
}
