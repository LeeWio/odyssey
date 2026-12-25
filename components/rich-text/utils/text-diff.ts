import { diffArrays, diffLines } from "diff";
import type { JSONContent } from "@tiptap/react";

export type TextDiffPart = {
  kind: "same" | "insert" | "delete";
  text: string;
};

function tokenize(value: string) {
  return value.match(/\s+|[\p{Script=Han}]|[^\s\p{Script=Han}]+/gu) ?? [];
}

// Align unchanged paragraphs first. Limit the amount of work for entirely
// rewritten passages without penalising a one-character edit in a long chapter.
export function createTextDiff(original: string, revised: string): TextDiffPart[] {
  const parts: TextDiffPart[] = [];
  function push(kind: TextDiffPart["kind"], text: string) {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ kind, text });
  }
  let budget = 4096;
  function compare(a: string, b: string) {
    if (!a || !b || budget <= 0) {
      push("delete", a);
      push("insert", b);
      return;
    }
    const changes = diffArrays(tokenize(a), tokenize(b), { maxEditLength: Math.min(budget, 512) });
    if (!changes) {
      budget -= 512;
      push("delete", a);
      push("insert", b);
      return;
    }
    for (const part of changes) {
      if (part.added || part.removed) budget -= part.count;
      push(part.added ? "insert" : part.removed ? "delete" : "same", part.value.join(""));
    }
  }
  const lines = diffLines(original, revised, { maxEditLength: 1024 });
  if (!lines) compare(original, revised);
  else {
    let removed = "",
      added = "";
    for (const line of lines) {
      if (line.removed) removed += line.value;
      else if (line.added) added += line.value;
      else {
        compare(removed, added);
        removed = added = "";
        push("same", line.value);
      }
    }
    compare(removed, added);
  }
  return parts;
}

export function extractDocumentText(document: JSONContent): string {
  const chunks: string[] = [];
  const visit = (node: JSONContent) => {
    if (typeof node.text === "string") chunks.push(node.text);
    if (node.type === "hardBreak") chunks.push("\n");
    if (["image", "attachment", "audio", "youtube"].includes(node.type ?? "")) {
      chunks.push(
        "\n[" +
          [node.type, node.attrs?.alt, node.attrs?.title, node.attrs?.src]
            .filter(Boolean)
            .join(" · ") +
          "]\n"
      );
    }
    if (node.type === "inlineMath" || node.type === "blockMath")
      chunks.push(String(node.attrs?.latex ?? ""));
    if (
      node.type &&
      [
        "paragraph",
        "heading",
        "blockquote",
        "listItem",
        "tableCell",
        "codeBlock",
        "codeSnippet",
      ].includes(node.type)
    ) {
      if (chunks.length > 0 && !chunks.at(-1)?.endsWith("\n")) chunks.push("\n");
    }
    node.content?.forEach(visit);
  };

  visit(document);

  return chunks
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Match only unambiguous blocks. Insertions before a paragraph change its index,
// but do not change its relative order and should not be reported as moves.
export function compareBlocks(before: JSONContent, after: JSONContent) {
  const a = before.content ?? [],
    b = after.content ?? [];
  const left = a.map(extractDocumentText),
    right = b.map(extractDocumentText);
  function positions(labels: string[]) {
    const map = new Map<string, number>();
    labels.forEach((value, i) => map.set(value, map.has(value) ? -1 : i));
    return map;
  }
  const previous = positions(left),
    next = positions(right);
  const edits = diffArrays(left, right, { maxEditLength: 512 });
  const moved = new Set(edits?.flatMap((change) => (change.removed ? change.value : [])) ?? []);
  const changes: { kind: "moved" | "formatted"; from: number; to: number; label: string }[] = [];
  const signature = (node: JSONContent) =>
    JSON.stringify(node, (key, value) => {
      if (["codeId", "uploadId", "data-toc-id", "id"].includes(key) || value === null)
        return undefined;
      if (key === "attrs")
        return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
      return value;
    });
  for (const [value, to] of next) {
    const from = previous.get(value);
    if (!value || from === undefined || from < 0 || to < 0) continue;
    const info = { from: from + 1, to: to + 1, label: value.slice(0, 66) };
    if (from !== to && moved.has(value)) changes.push({ ...info, kind: "moved" });
    if (signature(a[from]) !== signature(b[to])) changes.push({ ...info, kind: "formatted" });
  }
  return changes;
}
