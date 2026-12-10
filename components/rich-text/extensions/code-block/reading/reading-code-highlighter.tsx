"use client";

import { createContext, useCallback, useEffect, useRef, type ReactNode } from "react";
import { createClientHighlighter } from "../highlighting/client-highlighter";
import type { CodeSnippet } from "../utils/code-snippets";
import type { HighlightedLines } from "../highlighting/highlight-code";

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
