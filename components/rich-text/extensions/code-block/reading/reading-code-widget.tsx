"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { readCodeBlockChrome } from "../utils/code-block-chrome";
import { readCodeBlockFrame } from "../utils/code-block-frame";
import { getCodeLineCount } from "../components/code-line-numbers";
import { readCodePresentation } from "../utils/code-presentation";
import { CodePreview } from "../components/code-preview";
import { Diagram } from "./diagram";
import { CodeWidget } from "../components/code-widget";
import { resolveCodeLanguage, type CodeSnippet } from "../utils/code-snippets";
import type { HighlightedLines } from "../highlighting/highlight-code";
import { ReadingCodeHighlighter } from "./reading-code-highlighter";
import { ReadingCodeWrap } from "./reading-code-wrap";
import { useCodeMorph } from "../hooks/use-code-morph";
import { useCodePlayback } from "../hooks/use-code-playback";

function tokenKey(item: CodeSnippet) {
  return `${item.language}\0${item.code}`;
}

export function ReadingCodeWidget({
  chrome,
  frame,
  snippets,
  presentation,
  showLineNumbers,
  initialTokens,
}: {
  chrome: unknown;
  frame: unknown;
  snippets: readonly (CodeSnippet & { id?: string })[];
  presentation?: unknown;
  showLineNumbers?: boolean;
  initialTokens?: HighlightedLines;
}) {
  const appearance = readCodeBlockChrome(chrome);
  const minimal = appearance === "none";
  const settings = useMemo(() => readCodePresentation(presentation), [presentation]);
  const initial = Math.min(settings.defaultStep, Math.max(0, snippets.length - 1));
  const [index, setIndex] = useState(initial);
  const [horizontalScrollable, setHorizontalScrollable] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const cache = useRef(new Map<string, HighlightedLines>());
  const [loaded, setLoaded] = useState<{ key: string; tokens: HighlightedLines }>();
  const reduced = useReducedMotionPreference();
  const highlight = useContext(ReadingCodeHighlighter);
  const wrap = useContext(ReadingCodeWrap);
  const selectedIndex = minimal ? initial : Math.min(index, snippets.length - 1);
  const snippet = snippets[selectedIndex];
  const isDiagram = snippet && resolveCodeLanguage(snippet.language) === "mermaid";
  const key = snippet ? tokenKey(snippet) : "";
  const animateSwitch = !reduced && snippets.length > 1;
  const { capture, clear } = useCodeMorph(viewport, ghosts, {
    step: selectedIndex,
    animateTokens: !wrap && !minimal && settings.morph && animateSwitch,
    animateHeight: animateSwitch && appearance === "segment",
    milliseconds: settings.duration,
  });

  const select = (next: number) => {
    const target = snippets[next];
    if (!target || next === selectedIndex) return;
    const targetKey = tokenKey(target);
    const tokens = cache.current.get(targetKey);
    if (!isDiagram && resolveCodeLanguage(target.language) !== "mermaid") capture();
    setLoaded(tokens === undefined ? undefined : { key: targetKey, tokens });
    setIndex(next);
  };

  const { inView, handlers, control } = useCodePlayback({
    root,
    settings,
    index: selectedIndex,
    count: snippets.length,
    enabled: !minimal,
    reduced,
    select,
    observe: true,
  });

  useEffect(() => {
    const pre = root.current?.querySelector<HTMLPreElement>("pre[data-code-source]");
    if (!pre || wrap) return;
    const updateFade = () => setOverflow(pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 1);
    const updateGeometry = () => {
      setHorizontalScrollable(pre.scrollWidth > pre.clientWidth);
      if (settings.longLines === "fade") updateFade();
    };
    const observer = new ResizeObserver(updateGeometry);
    observer.observe(pre);
    if (pre.firstElementChild) observer.observe(pre.firstElementChild);
    if (settings.longLines === "fade") pre.addEventListener("scroll", updateFade);
    updateGeometry();
    return () => {
      observer.disconnect();
      pre.removeEventListener("scroll", updateFade);
    };
  }, [key, settings.longLines, wrap]);

  useEffect(() => {
    if (!snippet || !inView || isDiagram) return;
    let active = true;
    const read = async (item: CodeSnippet) => {
      const cacheKey = tokenKey(item);
      if (cache.current.has(cacheKey)) return cache.current.get(cacheKey)!;
      const tokens = highlight
        ? await highlight(item)
        : await import("../highlighting/highlight-code").then(({ highlightCode }) =>
            highlightCode(item)
          );
      if (active) {
        if (cache.current.size >= 4) cache.current.delete(cache.current.keys().next().value!);
        cache.current.set(cacheKey, tokens);
      }
      return tokens;
    };
    void (async () => {
      if (selectedIndex !== initial || initialTokens === undefined) {
        const tokens = await read(snippet);
        if (active) setLoaded({ key, tokens });
      }
      const next = minimal ? undefined : snippets[(selectedIndex + 1) % snippets.length];
      if (active && next && next !== snippet && resolveCodeLanguage(next.language) !== "mermaid")
        await read(next);
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [
    highlight,
    inView,
    initial,
    initialTokens,
    isDiagram,
    key,
    minimal,
    selectedIndex,
    snippet,
    snippets,
  ]);

  const groupHeight = useMemo(() => {
    if (appearance !== "windows" || settings.height !== "stable" || snippets.length < 2)
      return undefined;
    return snippets.reduce(
      (height, item) => Math.max(height, getCodeLineCount(item.code) * settings.lineHeight),
      0
    );
  }, [appearance, settings.height, settings.lineHeight, snippets]);

  if (!snippet) return null;
  if (isDiagram && (minimal || snippets.length === 1)) return <Diagram source={snippet.code} />;

  const tokens =
    selectedIndex === initial && initialTokens !== undefined
      ? initialTokens
      : loaded?.key === key
        ? loaded.tokens
        : null;
  return (
    <div
      ref={root}
      data-reading-code=""
      data-code-overflow={
        !isDiagram && !wrap && settings.longLines === "fade" && overflow ? "true" : undefined
      }
      className="min-w-0"
      {...handlers}
    >
      <CodeWidget
        chrome={appearance}
        frame={readCodeBlockFrame(frame)}
        snippets={snippets}
        selectedIndex={selectedIndex}
        onSelect={select}
        copyText={snippet.code}
        presentation={settings}
        playback={control}
      >
        <div
          ref={viewport}
          data-code-morph-viewport=""
          className="relative min-w-0"
          onScrollCapture={clear}
        >
          {isDiagram ? (
            <Diagram source={snippet.code} />
          ) : (
            <CodePreview
              code={snippet.code}
              tokens={tokens}
              showLineNumbers={showLineNumbers}
              presentation={settings}
              highlight={snippet.highlight}
              morph={!minimal && settings.morph && snippets.length > 1}
              allowExpand={!minimal}
              wrap={wrap}
              horizontalScrollable={!wrap && horizontalScrollable}
              minHeight={
                groupHeight === undefined ? undefined : Math.min(groupHeight, settings.maxHeight)
              }
              stableHeight={groupHeight !== undefined && groupHeight > settings.maxHeight}
            />
          )}
          <div
            ref={ghosts}
            data-code-morph-ghosts=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden font-mono text-[length:var(--code-size)] leading-[var(--code-line)] whitespace-pre select-none"
          />
        </div>
      </CodeWidget>
    </div>
  );
}
