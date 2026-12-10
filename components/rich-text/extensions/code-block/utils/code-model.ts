import type { JSONContent } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { readCodeSnippets, type CodeSnippet } from "./code-snippets";
import { readCodeBlockChrome } from "./code-block-chrome";
import { readCodeBlockFrame } from "./code-block-frame";
import { compactCodePresentation, readCodeFocus, readCodePresentation } from "./code-presentation";
export const CODE_GROUP = "highlightedCodeBlock";
export const CODE_SNIPPET = "codeSnippet";
export const isCodeText = (name: string) => name === "codeBlock" || name === CODE_SNIPPET;
export const defaultCodeFileIndex = (node: Node) =>
  Math.min(readCodePresentation(node.attrs.presentation).defaultStep, node.childCount - 1);
export const codeText = (node: JSONContent): string =>
  node.text ?? node.content?.map(codeText).join("") ?? "";
export function codeFiles(node: JSONContent): (CodeSnippet & { id?: string })[] {
  if (node.content?.some((child) => child.type === CODE_SNIPPET))
    return node.content.map((child) => ({
      id: child.attrs?.codeId,
      name: typeof child.attrs?.name === "string" ? child.attrs.name : undefined,
      language: typeof child.attrs?.language === "string" ? child.attrs.language : null,
      fileName: typeof child.attrs?.fileName === "string" ? child.attrs.fileName : undefined,
      highlight: readCodeFocus(child.attrs?.highlight) || undefined,
      code: codeText(child),
    }));
  return readCodeSnippets(node.attrs?.snippets);
}
/** Legacy source moves to text children exactly once; existing text always wins over stale attrs. */
export function normalizeCodeDocument(document: JSONContent): JSONContent {
  const used = new Set<string>();
  const reserved = new Set<string>();
  const reserve = (node: JSONContent) => {
    if (typeof node.attrs?.codeId === "string") reserved.add(node.attrs.codeId);
    node.content?.forEach(reserve);
  };
  reserve(document);
  let serial = 0;
  const identity = (value: unknown) => {
    if (typeof value === "string" && /^[\w-]{1,100}$/.test(value) && !used.has(value)) {
      used.add(value);
      return value;
    }
    let id: string;
    do {
      id = `code-${++serial}`;
    } while (used.has(id) || reserved.has(id));
    used.add(id);
    return id;
  };
  const visit = (node: JSONContent): JSONContent => {
    if (node.type === CODE_GROUP) {
      const attrs = { ...node.attrs };
      delete attrs.snippets;
      attrs.presentation = compactCodePresentation(attrs.presentation);
      const files = codeFiles(node);
      return {
        ...node,
        attrs: {
          ...attrs,
          codeId: identity(attrs.codeId),
          chrome: readCodeBlockChrome(attrs.chrome),
          frame: readCodeBlockFrame(attrs.frame),
          showLineNumbers: attrs.showLineNumbers !== false,
        },
        content: files.map((file) =>
          visit({
            type: CODE_SNIPPET,
            attrs: {
              codeId: file.id,
              name: file.name ?? null,
              language: file.language,
              fileName: file.fileName ?? null,
              highlight: file.highlight ?? null,
            },
            ...(file.code ? { content: [{ type: "text", text: file.code }] } : {}),
          })
        ),
      };
    }
    if (isCodeText(node.type ?? ""))
      return {
        ...node,
        attrs: {
          ...node.attrs,
          ...(node.attrs?.presentation !== undefined && {
            presentation: compactCodePresentation(node.attrs.presentation),
          }),
          codeId: identity(node.attrs?.codeId),
          fileName:
            typeof node.attrs?.fileName === "string" ? node.attrs.fileName.slice(0, 120) : null,
          highlight: readCodeFocus(node.attrs?.highlight) || null,
          name: typeof node.attrs?.name === "string" ? node.attrs.name : null,
          language: typeof node.attrs?.language === "string" ? node.attrs.language : null,
        },
        ...(node.content ? { content: node.content.map(visit) } : {}),
      };
    return { ...node, ...(node.content ? { content: node.content.map(visit) } : {}) };
  };
  return visit(document);
}
export const escapeCodeMarkup = (text: string) =>
  text.replace(
    /[&<>"\r\n]/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\r": "&#13;", "\n": "&#10;" })[c]!
  );

export function codeLineEndings(code: string): string | undefined {
  return code.includes("\r")
    ? (code.match(/\r\n|\r|\n/g) ?? [])
        .map((eol) => (eol === "\r\n" ? "b" : eol === "\r" ? "r" : "n"))
        .join("")
    : undefined;
}
export function codeFromElement(element: HTMLElement): string {
  const text = element.querySelector("code")?.textContent ?? element.textContent ?? "";
  const endings = element.getAttribute("data-code-eol");
  if (!endings || !/^[brn]+$/.test(endings)) return text;
  const normalized = text.replace(/\r\n|\r|\n/g, "\n");
  if ((normalized.match(/\n/g) ?? []).length !== endings.length) return text;
  let index = 0;
  return normalized.replace(/\n/g, () => ({ b: "\r\n", r: "\r", n: "\n" })[endings[index++]!]!);
}
