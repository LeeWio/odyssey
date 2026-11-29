import type { CodeSnippet } from "./code-snippets";
import type { HighlightedLines } from "./highlight-code";

/** One disposable worker per editor; a stale request can never update a newer document. */
export function createClientHighlighter() {
  let worker: Worker | undefined,
    failed = false,
    serial = 0;
  const pending = new Map<number, (tokens: HighlightedLines) => void>();
  const cancel = () => {
    for (const resolve of pending.values()) resolve(null);
    pending.clear();
  };
  const stop = () => {
    failed = true;
    cancel();
    worker?.terminate();
    worker = undefined;
  };
  return {
    cancel,
    destroy: stop,
    highlight(snippet: CodeSnippet): Promise<HighlightedLines> {
      if (failed || typeof Worker === "undefined") return Promise.resolve(null);
      try {
        if (!worker) {
          worker = new Worker(new URL("./highlight-worker.ts", import.meta.url), {
            type: "module",
            name: "code-highlighter",
          });
          worker.onmessage = (event: MessageEvent<{ id: number; tokens: HighlightedLines }>) => {
            pending.get(event.data.id)?.(event.data.tokens);
            pending.delete(event.data.id);
          };
          worker.onerror = stop;
          worker.onmessageerror = stop;
        }
        const id = ++serial;
        return new Promise((resolve) => {
          pending.set(id, resolve);
          worker!.postMessage({ id, snippet });
        });
      } catch {
        stop();
        return Promise.resolve(null);
      }
    },
  };
}
