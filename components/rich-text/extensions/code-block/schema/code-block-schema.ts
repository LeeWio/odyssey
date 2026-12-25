import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";
import CodeBlock from "@tiptap/extension-code-block";
import { readCodeBlockChrome } from "../utils/code-block-chrome";
import { readCodeBlockFrame } from "../utils/code-block-frame";
import {
  CODE_GROUP,
  CODE_SNIPPET,
  codeFiles,
  codeText,
  codeFromElement,
  codeLineEndings,
  escapeCodeMarkup,
} from "../utils/code-model";
import {
  compactCodePresentation,
  parseCodePresentation,
  readCodeFocus,
} from "../utils/code-presentation";

const presentationAttributes = () => ({
  presentation: {
    default: null,
    parseHTML: (el: HTMLElement) =>
      parseCodePresentation(el.getAttribute("data-code-presentation")),
    renderHTML: (attrs: Record<string, unknown>) => {
      const value = compactCodePresentation(attrs.presentation);
      return value ? { "data-code-presentation": JSON.stringify(value) } : {};
    },
  },
});
const presentationMarkup = (attrs: Record<string, unknown>) => {
  const value = compactCodePresentation(attrs.presentation);
  return value ? ` data-code-presentation="${escapeCodeMarkup(JSON.stringify(value))}"` : "";
};
const fileMarkup = (attrs: { fileName?: string; highlight?: string }) =>
  (attrs.fileName ? ` data-code-file="${escapeCodeMarkup(attrs.fileName)}"` : "") +
  (attrs.highlight ? ` data-code-focus="${escapeCodeMarkup(readCodeFocus(attrs.highlight))}"` : "");

export const HIGHLIGHTED_CODE_BLOCK = CODE_GROUP;
const fileAttributes = () => ({
  fileName: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-code-file") || null,
    renderHTML: (attrs: Record<string, unknown>) =>
      attrs.fileName ? { "data-code-file": attrs.fileName } : {},
  },
  highlight: {
    default: null,
    parseHTML: (el: HTMLElement) => readCodeFocus(el.getAttribute("data-code-focus")) || null,
    renderHTML: (attrs: Record<string, unknown>) =>
      readCodeFocus(attrs.highlight) ? { "data-code-focus": readCodeFocus(attrs.highlight) } : {},
  },
  codeId: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-code-id"),
    renderHTML: (attrs: Record<string, unknown>) =>
      attrs.codeId ? { "data-code-id": attrs.codeId } : {},
  },
  name: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-name") || null,
    renderHTML: (attrs: Record<string, unknown>) => (attrs.name ? { "data-name": attrs.name } : {}),
  },
});
export const codeBlockAttributes = () => ({
  ...fileAttributes(),
  ...presentationAttributes(),
  showLineNumbers: {
    default: true,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-show-line-numbers") !== "false",
    renderHTML: (attrs: Record<string, unknown>) => ({
      "data-show-line-numbers": String(attrs.showLineNumbers !== false),
    }),
  },
  chrome: {
    default: "none",
    parseHTML: (el: HTMLElement) => readCodeBlockChrome(el.getAttribute("data-chrome")),
    renderHTML: (attrs: Record<string, unknown>) => ({
      "data-chrome": readCodeBlockChrome(attrs.chrome),
    }),
  },
  frame: {
    default: "solid",
    parseHTML: (el: HTMLElement) => readCodeBlockFrame(el.getAttribute("data-frame")),
    renderHTML: (attrs: Record<string, unknown>) => ({
      "data-frame": readCodeBlockFrame(attrs.frame),
    }),
  },
});
export const CodeBlockTextSchema = CodeBlock.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...codeBlockAttributes(),
    };
  },
  parseHTML() {
    return [
      {
        tag: "pre",
        preserveWhitespace: "full",
        getContent: (el, schema) => {
          const text = codeFromElement(el as HTMLElement);
          return text ? Fragment.from(schema.text(text)) : Fragment.empty;
        },
      },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "pre",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-code-eol": codeLineEndings(node.textContent),
      }),
      [
        "code",
        {
          class: node.attrs.language
            ? this.options.languageClassPrefix + node.attrs.language
            : null,
        },
        0,
      ],
    ];
  },
  renderMarkdown(node) {
    const code = codeText(node),
      attrs = node.attrs ?? {},
      language = attrs.language ?? "";
    if (
      attrs.name ||
      attrs.fileName ||
      attrs.highlight ||
      compactCodePresentation(attrs.presentation) ||
      (attrs.chrome && attrs.chrome !== "segment") ||
      (attrs.frame && attrs.frame !== "inset") ||
      attrs.showLineNumbers === false ||
      code.includes("\r") ||
      /[^\w+#.-]/.test(language)
    ) {
      return `<pre data-code-id="${escapeCodeMarkup(attrs.codeId ?? "")}"${presentationMarkup(attrs)}${fileMarkup(attrs)} data-name="${escapeCodeMarkup(attrs.name ?? "")}" data-chrome="${readCodeBlockChrome(attrs.chrome)}" data-frame="${readCodeBlockFrame(attrs.frame)}" data-show-line-numbers="${attrs.showLineNumbers !== false}"><code class="language-${escapeCodeMarkup(language)}">${escapeCodeMarkup(code)}</code></pre>`;
    }
    const fence = "`".repeat(
      Math.max(3, ...Array.from(code.matchAll(/`+/g), (match) => match[0].length + 1))
    );
    return `${fence}${language}\n${code}\n${fence}`;
  },
}).configure({ exitOnTripleEnter: true, enableTabIndentation: false });
export const CodeSnippetSchema = Node.create({
  name: CODE_SNIPPET,
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  isolating: true,
  addAttributes() {
    return {
      ...fileAttributes(),
      language: {
        default: null,
        parseHTML: (el) =>
          el.getAttribute("data-language") ||
          el.querySelector("code")?.className.replace(/^language-/, "") ||
          null,
        renderHTML: (attrs) => ({ "data-language": attrs.language }),
      },
    };
  },
  parseHTML: () => [
    {
      tag: `div[data-highlighted-code-block] > pre`,
      priority: 100,
      preserveWhitespace: "full",
      getContent: (element, schema) => {
        const text = codeFromElement(element as HTMLElement);
        return text ? Fragment.from(schema.text(text)) : Fragment.empty;
      },
    },
  ],
  renderHTML({ node, HTMLAttributes }) {
    return [
      "pre",
      mergeAttributes(HTMLAttributes, {
        "data-code-snippet": "",
        "data-code-eol": codeLineEndings(node.textContent),
      }),
      ["code", 0],
    ];
  },
});
export const HighlightedCodeBlockSchema = Node.create({
  name: CODE_GROUP,
  group: "block",
  content: `${CODE_SNIPPET}+`,
  isolating: true,
  defining: true,
  addAttributes() {
    return {
      codeId: fileAttributes().codeId,
      ...presentationAttributes(),
      chrome: {
        default: "segment",
        parseHTML: (el) => readCodeBlockChrome(el.getAttribute("data-chrome")),
        rendered: false,
      },
      frame: {
        default: "inset",
        parseHTML: (el) => readCodeBlockFrame(el.getAttribute("data-frame")),
        rendered: false,
      },
      showLineNumbers: {
        default: true,
        parseHTML: (el) => el.getAttribute("data-show-line-numbers") !== "false",
        rendered: false,
      },
    };
  },
  parseHTML: () => [{ tag: "div[data-highlighted-code-block]" }],
  renderHTML({ node, HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-highlighted-code-block": "",
        "data-chrome": readCodeBlockChrome(node.attrs.chrome),
        "data-frame": readCodeBlockFrame(node.attrs.frame),
        "data-show-line-numbers": String(node.attrs.showLineNumbers !== false),
      }),
      0,
    ];
  },
  renderMarkdown(node: JSONContent) {
    const attrs = node.attrs ?? {},
      files = codeFiles(node);
    return `<div data-highlighted-code-block="" data-code-id="${escapeCodeMarkup(attrs.codeId ?? "")}"${presentationMarkup(attrs)} data-chrome="${readCodeBlockChrome(attrs.chrome)}" data-frame="${readCodeBlockFrame(attrs.frame)}" data-show-line-numbers="${attrs.showLineNumbers !== false}">${files.map((file) => `<pre data-code-id="${escapeCodeMarkup(file.id ?? "")}"${fileMarkup(file)}${file.name ? ` data-name="${escapeCodeMarkup(file.name)}"` : ""}${file.language ? ` data-language="${escapeCodeMarkup(file.language)}"` : ""}><code>${escapeCodeMarkup(file.code)}</code></pre>`).join("")}</div>`;
  },
});
