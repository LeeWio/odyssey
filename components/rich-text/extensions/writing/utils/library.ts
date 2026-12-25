import type { Editor, JSONContent, Range } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { Selection } from "@tiptap/pm/state";
import { isJSONContentTree } from "../../../utils/document-normalizer";
import { normalizeLinkUrl } from "../../../utils/link-utils";

export type Snippet = {
  name: string;
  category?: string;
  favorite?: boolean;
  template?: boolean;
  content: JSONContent[];
};
const keyFor = (user: string | null | undefined) => JSON.stringify(["odyssey:snippets:1", user]);

export function readSnippets(user: string | null | undefined): Snippet[] {
  try {
    const data = JSON.parse(localStorage.getItem(keyFor(user)) ?? "[]");
    return Array.isArray(data)
      ? data.filter(
          (item) =>
            typeof item?.name === "string" &&
            (item.category === undefined || typeof item.category === "string") &&
            Array.isArray(item.content) &&
            item.content.length &&
            item.content.every(isJSONContentTree)
        )
      : [];
  } catch {
    return [];
  }
}

export function storeSnippets(user: string | null | undefined, items: Snippet[]) {
  try {
    localStorage.setItem(keyFor(user), JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

const allowed = new Set([
  "paragraph",
  "text",
  "heading",
  "hardBreak",
  "bulletList",
  "orderedList",
  "listItem",
  "taskList",
  "taskItem",
  "blockquote",
  "callout",
  "horizontalRule",
  "emoji",
  "mention",
  "table",
  "tableRow",
  "tableCell",
  "tableHeader",
  "details",
  "detailsSummary",
  "detailsContent",
  "codeBlock",
  "highlightedCodeBlock",
  "codeSnippet",
  "columns",
  "column",
]);
function clean(node: JSONContent): JSONContent {
  if (!node.type || !allowed.has(node.type)) throw new Error("Unsupported snippet");
  const attrs = { ...node.attrs };
  delete attrs.codeId;
  if (node.type === "heading") {
    delete attrs.id;
    delete attrs["data-toc-id"];
  }
  const marks = node.marks?.map((mark) => {
    if (mark.type !== "link") return mark;
    const href = normalizeLinkUrl(String(mark.attrs?.href ?? ""));
    if (!href) throw new Error("Invalid link");
    return { ...mark, attrs: { href, target: mark.attrs?.target === "_blank" ? "_blank" : null } };
  });
  return { ...node, attrs, marks, content: node.content?.map(clean) };
}

function checked(editor: Editor, content: JSONContent[]) {
  const nodes = content.map((item) => editor.schema.nodeFromJSON(clean(item)));
  if (!nodes.length || !nodes.every((node) => node.isInline === nodes[0].isInline))
    throw new Error("Invalid fragment");
  const parent = nodes[0].isInline ? editor.schema.nodes.paragraph : editor.schema.topNodeType;
  parent.createChecked(null, nodes).check();
  return Fragment.fromArray(nodes);
}

export function capture(editor: Editor, wholeDocument = false): JSONContent[] | null {
  const { selection, doc } = editor.state;
  if (wholeDocument ? editor.isEmpty : selection.empty) return null;
  try {
    const slice = wholeDocument
      ? doc.slice(0, doc.content.size)
      : doc.slice(selection.from, selection.to);
    return checked(editor, slice.content.toJSON()).toJSON();
  } catch {
    return null;
  }
}

export function insertWritingContent(editor: Editor, range: Range, content: JSONContent[]) {
  if (editor.isDestroyed || !editor.isEditable || editor.view.composing) return false;
  const { doc, tr } = editor.state;
  const start = doc.resolve(range.from),
    end = doc.resolve(range.to);
  if (!start.sameParent(end) || !["paragraph", "heading"].includes(start.parent.type.name))
    return false;
  try {
    const fragment = checked(editor, content);
    closeHistory(tr);
    if (fragment.firstChild?.isBlock) {
      if (start.depth !== 1) return false;
      const pieces = [];
      if (start.parentOffset) pieces.push(start.parent.cut(0, start.parentOffset));
      pieces.push(...fragment.content);
      if (end.parentOffset < end.parent.content.size) {
        const tail = end.parent.cut(end.parentOffset);
        pieces.push(
          start.parentOffset ? editor.schema.nodes.paragraph.create(null, tail.content) : tail
        );
      }
      tr.replaceWith(start.before(), end.after(), pieces);
      const pos =
        start.before() + (start.parentOffset ? start.parentOffset + 2 : 0) + fragment.size;
      tr.setSelection(Selection.near(tr.doc.resolve(pos), -1));
    } else {
      tr.replaceWith(range.from, range.to, fragment);
      tr.setSelection(Selection.near(tr.doc.resolve(range.from + fragment.size), -1));
    }
    tr.doc.check();
    editor.view.dispatch(tr.scrollIntoView());
    return true;
  } catch {
    return false;
  }
}

export const templateNames = ["technical", "travel", "weekly", "reading"] as const;
export function makeTemplate(headings: string): JSONContent[] {
  return headings
    .split("|")
    .flatMap((text) => [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] },
      { type: "paragraph" },
    ]);
}

export function mergeSnippets(editor: Editor, existing: Snippet[], source: string) {
  const data: unknown = JSON.parse(source);
  if (!Array.isArray(data) || data.length > 1000) throw new Error("Invalid library");
  const merged = new Map(existing.map((item) => [item.name, item]));
  for (const item of data) {
    if (
      typeof item?.name !== "string" ||
      !item.name.trim() ||
      item.name.length > 48 ||
      !Array.isArray(item.content) ||
      !item.content.every(isJSONContentTree)
    )
      throw new Error("Invalid snippet");
    const name = item.name.trim();
    if (!merged.has(name))
      merged.set(name, {
        name,
        content: checked(editor, item.content).toJSON(),
        category: typeof item.category === "string" ? item.category.slice(0, 32) : "",
        favorite: item.favorite === true,
        template: item.template === true,
      });
  }
  return Array.from(merged.values());
}
