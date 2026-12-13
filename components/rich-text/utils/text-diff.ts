import type { JSONContent } from "@tiptap/react";

export type TextDiffPart = {
  kind: "same" | "insert" | "delete";
  text: string;
};

function tokenize(value: string) {
  return value.match(/\s+|[\p{Script=Han}]|[^\s\p{Script=Han}]+/gu) ?? [];
}

const MAX_COMPARISON_CELLS = 2_000_000;

/** A deterministic diff that keeps Latin text word-level and CJK text character-level. */
export function createTextDiff(original: string, revised: string): TextDiffPart[] {
  const left = tokenize(original);
  const right = tokenize(revised);

  if (left.length * right.length > MAX_COMPARISON_CELLS) {
    return [
      ...(original ? [{ kind: "delete" as const, text: original }] : []),
      ...(revised ? [{ kind: "insert" as const, text: revised }] : []),
    ];
  }

  const table = Array.from({ length: left.length + 1 }, () =>
    new Array<number>(right.length + 1).fill(0)
  );

  for (let row = left.length - 1; row >= 0; row -= 1) {
    for (let column = right.length - 1; column >= 0; column -= 1) {
      table[row][column] =
        left[row] === right[column]
          ? table[row + 1][column + 1] + 1
          : Math.max(table[row + 1][column], table[row][column + 1]);
    }
  }

  const parts: TextDiffPart[] = [];
  const push = (kind: TextDiffPart["kind"], text: string) => {
    if (!text) return;
    const previous = parts.at(-1);
    if (previous?.kind === kind) previous.text += text;
    else parts.push({ kind, text });
  };

  let row = 0;
  let column = 0;
  while (row < left.length || column < right.length) {
    if (row < left.length && column < right.length && left[row] === right[column]) {
      push("same", left[row]);
      row += 1;
      column += 1;
    } else if (
      column < right.length &&
      (row === left.length || table[row][column + 1] > table[row + 1][column])
    ) {
      push("insert", right[column]);
      column += 1;
    } else {
      push("delete", left[row]);
      row += 1;
    }
  }

  return parts;
}

export function extractDocumentText(document: JSONContent): string {
  const chunks: string[] = [];
  const visit = (node: JSONContent) => {
    if (typeof node.text === "string") chunks.push(node.text);
    if (
      node.type &&
      ["paragraph", "heading", "blockquote", "listItem", "tableCell"].includes(node.type)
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
