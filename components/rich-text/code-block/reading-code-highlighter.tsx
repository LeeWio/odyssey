"use client";

import { createContext, useCallback, useEffect, useRef, type ReactNode } from "react";
import { createClientHighlighter } from "./client-highlighter";
import type { CodeSnippet } from "./code-snippets";
import type { HighlightedLines } from "./highlight-code";

export const ReadingCodeHighlighter = createContext<
  ((snippet: CodeSnippet) => Promise<HighlightedLines>) | null
>(null);

export function ReadingCodeHighlighterProvider({ children }: { children: ReactNode }) {
  const client = useRef<ReturnType<typeof createClientHighlighter> | null>(null);
  const highlight = useCallback((snippet: CodeSnippet) => {
    client.current ??= createClientHighlighter();
    return client.current.highlight(snippet);
  }, []);

  useEffect(
    () => () => {
      client.current?.destroy();
      client.current = null;
    },
    []
  );

  return <ReadingCodeHighlighter value={highlight}>{children}</ReadingCodeHighlighter>;
}
