import type { Fragment, Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { createClientHighlighter } from "../highlighting/client-highlighter";
import { isCodeText } from "../utils/code-model";
import { CODE_SYNTAX_COLOR } from "../utils/code-presentation";
import { resolveCodeLanguage } from "../utils/code-snippets";
import type { HighlightedLines } from "../highlighting/highlight-code";

type Language = ReturnType<typeof resolveCodeLanguage>;
type Source = { content: Fragment; language: Language };
type CodeBlock = { node: Node; pos: number; source: Source };
type SyntaxState = {
  blocks: CodeBlock[];
  completed: Map<Source, HighlightedLines>;
  decorations: DecorationSet;
};
type HighlightResult = { source: Source; tokens: HighlightedLines };

const syntaxKey = new PluginKey<SyntaxState>("code-syntax");

function replaceHighlights(
  decorations: DecorationSet,
  doc: Node,
  { node, pos }: CodeBlock,
  tokens: HighlightedLines
) {
  const from = pos + 1;
  const to = from + node.content.size;
  const spans: Decoration[] = [];
  for (const line of tokens ?? []) {
    for (const token of line) {
      const start = from + token.offset;
      const end = start + token.content.length;
      if (start >= from && start < end && end <= to) {
        spans.push(
          Decoration.inline(start, end, {
            class: CODE_SYNTAX_COLOR,
            "data-code-token": "",
            style: `--syntax-light:${token.htmlStyle?.color ?? "inherit"};--syntax-dark:${token.htmlStyle?.["--shiki-dark"] ?? "inherit"}`,
          })
        );
      }
    }
  }
  return decorations.remove(decorations.find(from, to)).add(doc, spans);
}

export function createCodeSyntaxPlugin() {
  // ProseMirror reuses immutable fragments when only positions or metadata change.
  const sources = new WeakMap<Fragment, Map<Language, Source>>();
  const collect = (doc: Node) => {
    const blocks: CodeBlock[] = [];
    doc.descendants((node, pos) => {
      if (!isCodeText(node.type.name)) return !node.isTextblock;
      const language = resolveCodeLanguage(node.attrs.language);
      let languages = sources.get(node.content);
      if (!languages) sources.set(node.content, (languages = new Map()));
      let source = languages.get(language);
      if (!source) languages.set(language, (source = { content: node.content, language }));
      blocks.push({ node, pos, source });
      return false;
    });
    return blocks;
  };

  return new Plugin<SyntaxState>({
    key: syntaxKey,
    state: {
      init: (_, { doc }) => ({
        blocks: collect(doc),
        completed: new Map(),
        decorations: DecorationSet.empty,
      }),
      apply(tr, state) {
        if (tr.docChanged) {
          const blocks = collect(tr.doc);
          const previous = new Map(
            state.blocks.map((block) => [tr.mapping.map(block.pos, 1), block])
          );
          const completed = new Map<Source, HighlightedLines>();
          let decorations = state.decorations.map(tr.mapping, tr.doc);
          for (const block of blocks) {
            const before = previous.get(block.pos);
            const tokens = state.completed.get(block.source);
            if (tokens !== undefined) completed.set(block.source, tokens);
            if (before?.source === block.source && !tr.mapping.mapResult(before.pos, 1).deleted) {
              continue;
            }
            // Keep mapped colors during edits to the same block and language. Replace
            // only this block once the worker finishes, or clear it if the language changes.
            if (tokens !== undefined || before?.source.language !== block.source.language) {
              decorations = replaceHighlights(decorations, tr.doc, block, tokens ?? null);
            }
          }
          return { blocks, completed, decorations };
        }

        const result = tr.getMeta(syntaxKey) as HighlightResult | undefined;
        if (!result) return state;
        const targets = state.blocks.filter(({ source }) => source === result.source);
        if (!targets.length) return state;

        const completed = new Map(state.completed).set(result.source, result.tokens);
        const decorations = targets.reduce(
          (set, block) => replaceHighlights(set, tr.doc, block, result.tokens),
          state.decorations
        );
        return { ...state, completed, decorations };
      },
    },
    props: { decorations: (state) => syntaxKey.getState(state)?.decorations },
    view(view) {
      const highlighter = createClientHighlighter();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let running = false;
      let destroyed = false;

      const schedule = (delay: number) => {
        clearTimeout(timer);
        timer = setTimeout(processNext, delay);
      };
      async function processNext() {
        timer = undefined;
        if (destroyed || running) return;
        const state = syntaxKey.getState(view.state);
        const next = state?.blocks.find(
          ({ source }) => source.language && source.content.size && !state.completed.has(source)
        );
        if (!next) return;
        const { source } = next;
        running = true;
        const tokens = await highlighter
          .highlight({ code: next.node.textContent, language: source.language ?? null })
          .catch(() => null);
        running = false;
        if (destroyed) return;
        // Results carry source identity, so ongoing prose edits cannot stale their offsets.
        if (syntaxKey.getState(view.state)?.blocks.some((block) => block.source === source)) {
          view.dispatch(
            view.state.tr.setMeta(syntaxKey, { source, tokens }).setMeta("addToHistory", false)
          );
        }
        if (timer === undefined) schedule(0);
      }

      schedule(0);
      return {
        update(view, previous) {
          if (previous.doc === view.state.doc) return;
          const before = new Set(syntaxKey.getState(previous)?.blocks.map((block) => block.source));
          if (syntaxKey.getState(view.state)?.blocks.some(({ source }) => !before.has(source))) {
            schedule(100);
          }
        },
        destroy() {
          destroyed = true;
          clearTimeout(timer);
          highlighter.destroy();
        },
      };
    },
  });
}
