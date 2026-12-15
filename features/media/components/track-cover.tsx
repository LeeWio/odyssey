"use client";

import musicNoteIcon from "@iconify-icons/gravity-ui/music-note";
import { Icon } from "@iconify/react";
import { useInView } from "motion/react";
import Image from "next/image";
import { useContext, useEffect, useRef, useState } from "react";
import { CoverContext } from "../context/cover-context";
import type { MediaTrack } from "../types";

export function TrackCover({
  track,
  className,
  showFallbackIcon = true,
}: {
  track: Pick<MediaTrack, "cover" | "coverFallbacks">;
  className: string;
  showFallbackIcon?: boolean;
}) {
  const covers = useContext(CoverContext);
  const retry = covers?.retry;
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const [loaded, setLoaded] = useState<string>();
  const { cover, coverFallbacks } = track;
  const attempt = (cover && covers?.attempts.get(cover)) || 0;
  const src = attempt === 0 ? cover : coverFallbacks?.[attempt - 1];
  const fallback = coverFallbacks?.[attempt];

  useEffect(() => {
    if (!visible || !cover || !fallback || loaded === src) return;
    const timer = window.setTimeout(() => retry?.(cover, attempt), 5000);
    return () => window.clearTimeout(timer);
  }, [attempt, cover, retry, fallback, loaded, src, visible]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`bg-surface-tertiary relative grid shrink-0 place-items-center overflow-hidden ${className}`}
    >
      {showFallbackIcon && (!src || loaded !== src) && (
        <span className="text-muted grid size-1/2 max-h-6 max-w-6 place-items-center">
          <Icon icon={musicNoteIcon} className="size-full" />
        </span>
      )}
      {src && (
        <Image
          key={src}
          src={src}
          alt=""
          fill
          unoptimized
          draggable={false}
          referrerPolicy="no-referrer"
          className="object-cover opacity-0 data-[loaded=true]:opacity-100 motion-safe:transition-opacity motion-safe:duration-100"
          data-loaded={src === loaded}
          onLoad={() => setLoaded(src)}
          onError={() => cover && retry?.(cover, attempt)}
        />
      )}
    </span>
  );
}
