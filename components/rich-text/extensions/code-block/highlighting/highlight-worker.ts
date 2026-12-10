import { highlightCode } from "./highlight-code";
import type { CodeSnippet } from "../utils/code-snippets";
// Source is transient input; only derived tokens return to the editor.
globalThis.addEventListener(
  "message",
  async (event: MessageEvent<{ id: number; snippet: CodeSnippet }>) => {
    const { id, snippet } = event.data;
    const tokens = await highlightCode(snippet);
    globalThis.postMessage({ id, tokens });
  }
);
