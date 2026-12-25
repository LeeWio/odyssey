"use client";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import Image from "next/image";

// Never insert user-authored SVG into the application DOM. Images cannot
// execute diagram scripts or navigate the parent document.
export function Diagram({ source }: { source: string }) {
  const zh = useLocale() === "zh";
  const [result, setResult] = useState<{ source: string; url?: string }>();
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        if (!source.trim() || source.length > 12000 || source.split("\n").length > 240)
          throw new Error();
        const { render } = await import("mermaid");
        if (!active) return;
        const { svg } = await render("diagram", source);
        if (active)
          setResult({ source, url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) });
      } catch {
        if (active) setResult({ source });
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source]);
  if (result?.source !== source) return null;
  return (
    <div contentEditable={false} className="my-3 overflow-auto">
      {result.url ? (
        <Image
          unoptimized
          width={800}
          height={500}
          className="mx-auto h-auto max-h-[60dvh] max-w-full object-contain"
          alt={zh ? "图表预览" : "Rendered diagram"}
          src={result.url}
        />
      ) : (
        <p role="status" className="text-muted text-sm">
          {zh ? "图表无法显示，请检查源代码。" : "Diagram unavailable. Check the source."}
        </p>
      )}
    </div>
  );
}
