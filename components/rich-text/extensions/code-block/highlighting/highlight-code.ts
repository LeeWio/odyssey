import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { resolveCodeLanguage, type CodeSnippet } from "../utils/code-snippets";

const grammars = {
  shellscript: () => import("shiki/dist/langs/shellscript.mjs"),
  c: () => import("shiki/dist/langs/c.mjs"),
  cpp: () => import("shiki/dist/langs/cpp.mjs"),
  cmake: () => import("shiki/dist/langs/cmake.mjs"),
  css: () => import("shiki/dist/langs/css.mjs"),
  html: () => import("shiki/dist/langs/html.mjs"),
  java: () => import("shiki/dist/langs/java.mjs"),
  javascript: () => import("shiki/dist/langs/javascript.mjs"),
  jsx: () => import("shiki/dist/langs/jsx.mjs"),
  json: () => import("shiki/dist/langs/json.mjs"),
  kotlin: () => import("shiki/dist/langs/kotlin.mjs"),
  mermaid: () => import("shiki/dist/langs/mermaid.mjs"),
  markdown: () => import("shiki/dist/langs/markdown.mjs"),
  python: () => import("shiki/dist/langs/python.mjs"),
  sql: () => import("shiki/dist/langs/sql.mjs"),
  typescript: () => import("shiki/dist/langs/typescript.mjs"),
  tsx: () => import("shiki/dist/langs/tsx.mjs"),
} satisfies Record<NonNullable<ReturnType<typeof resolveCodeLanguage>>, () => Promise<unknown>>;

const themes = { light: "github-light", dark: "github-dark" } as const;
const MAX_HIGHLIGHT_LENGTH = 50_000;
const MAX_HIGHLIGHT_LINE_LENGTH = 2_000;

function createHighlighter() {
  return createHighlighterCore({
    themes: [
      import("shiki/dist/themes/github-light.mjs"),
      import("shiki/dist/themes/github-dark.mjs"),
    ],
    engine: createJavaScriptRegexEngine(),
  });
}

let highlighterPromise: ReturnType<typeof createHighlighter> | undefined;
const languageLoads = new Map<string, Promise<void>>();

async function tokenizeCode({ code, language }: CodeSnippet) {
  const lang = resolveCodeLanguage(language);
  if (
    !lang ||
    !code ||
    code.length > MAX_HIGHLIGHT_LENGTH ||
    code.split("\n").some((line) => line.length > MAX_HIGHLIGHT_LINE_LENGTH)
  )
    return null;

  try {
    const highlighter = await (highlighterPromise ??= createHighlighter().catch(
      (error: unknown) => {
        highlighterPromise = undefined;
        throw error;
      }
    ));

    if (!highlighter.getLoadedLanguages().includes(lang)) {
      let load = languageLoads.get(lang);
      if (!load) {
        load = highlighter.loadLanguage(grammars[lang]()).finally(() => languageLoads.delete(lang));
        languageLoads.set(lang, load);
      }
      await load;
    }

    return highlighter.codeToTokens(code, { lang, themes }).tokens;
  } catch {
    return null;
  }
}

export type HighlightedLines = Awaited<ReturnType<typeof tokenizeCode>>;

// LRU bounds source retention as well as token count. In-flight requests are shared.
const cache = new Map<string, { tokens: HighlightedLines; size: number }>();
const pending = new Map<string, Promise<HighlightedLines>>();
const MAX_CACHE_ENTRIES = 24;
const MAX_CACHE_CHARACTERS = 200_000;
let retainedCharacters = 0;
export async function highlightCode(
  snippet: CodeSnippet
): Promise<Awaited<ReturnType<typeof tokenizeCode>>> {
  const language = resolveCodeLanguage(snippet.language);
  if (
    !language ||
    !snippet.code ||
    snippet.code.length > MAX_HIGHLIGHT_LENGTH ||
    snippet.code.split(/\r\n|\r|\n/).some((line) => line.length > MAX_HIGHLIGHT_LINE_LENGTH)
  )
    return null;
  const key = `${language}\0${snippet.code}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit.tokens;
  }
  const running = pending.get(key);
  if (running) return running;
  const job = tokenizeCode(snippet)
    .then((tokens) => {
      if (tokens) {
        cache.set(key, { tokens, size: snippet.code.length });
        retainedCharacters += snippet.code.length;
        while (cache.size > MAX_CACHE_ENTRIES || retainedCharacters > MAX_CACHE_CHARACTERS) {
          const oldest = cache.keys().next().value!;
          retainedCharacters -= cache.get(oldest)!.size;
          cache.delete(oldest);
        }
      }
      return tokens;
    })
    .finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}
