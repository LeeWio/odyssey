"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import Image from "next/image";

// Keep user-authored SVG isolated in an image, never in the application DOM.
export function Diagram({ source }: { source: string }) {
  const zh = useLocale() === "zh";
  const root = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ source: string; url?: string }>();
  useEffect(() => {
    // Article preview can override the page's color mode.
    const scope = root.current?.closest<HTMLElement>("[data-theme]") ?? document.documentElement;
    let version = 0;
    const draw = async () => {
      const request = ++version;
      try {
        if (!source.trim() || source.length > 12000 || source.split("\n").length > 240)
          throw new Error();
        const { render } = await import("mermaid");
        if (request !== version) return;
        const { svg } = await render("diagram", source, {
          config: {
            securityLevel: "strict",
            theme: scope.dataset.theme?.endsWith("-dark") ? "dark" : "default",
          },
        });
        if (request === version)
          setResult({ source, url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) });
      } catch {
        if (request === version) setResult({ source });
      }
    };
    const observer = new MutationObserver(() => void draw());
    observer.observe(scope, { attributes: true, attributeFilter: ["data-theme"] });
    void draw();
    return () => {
      version++;
      observer.disconnect();
    };
  }, [source]);

  const fallback = (
    <details>
      <summary className="cursor-pointer">{zh ? "查看图表源码" : "View diagram source"}</summary>
      <pre className="overflow-x-auto">
        <code>{source}</code>
      </pre>
    </details>
  );
  return (
    <div ref={root} data-reading-diagram="" contentEditable={false} className="my-3 min-w-0">
      {result?.source !== source ? (
        <noscript>{fallback}</noscript>
      ) : result.url ? (
        <Image
          unoptimized
          width={800}
          height={500}
          className="mx-auto h-auto max-h-[60dvh] max-w-full object-contain"
          alt={zh ? "图表预览" : "Rendered diagram"}
          src={result.url}
          onError={() => setResult((current) => (current === result ? { source } : current))}
        />
      ) : (
        <>
          <p role="status" className="text-muted text-sm">
            {zh ? "图表暂时无法显示。" : "Diagram unavailable."}
          </p>
          {source.trim() && fallback}
        </>
      )}
    </div>
  );
}
