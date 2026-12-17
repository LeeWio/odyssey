import type { Editor } from "@tiptap/core";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import { closeHistory } from "@tiptap/pm/history";
import { hasPendingMediaUploads } from "../../../utils/document-normalizer";

export function blocksOf(doc: PMNode) {
  const blocks: { node: PMNode; pos: number; level: number; end: number }[] = [];
  const stack: number[] = [];
  doc.forEach((node, pos, index) => {
    const level = node.type.name === "heading" ? Number(node.attrs.level) : 0;
    if (level) {
      while (stack.length && blocks[stack[stack.length - 1]].level >= level)
        blocks[stack.pop()!].end = index;
      stack.push(index);
    }
    blocks.push({ node, pos, level, end: level ? doc.childCount : index + 1 });
  });
  return blocks;
}

export type Blocks = ReturnType<typeof blocksOf>;
export function boundary(doc: PMNode, blocks: Blocks, index: number) {
  return blocks[index]?.pos ?? doc.content.size;
}

export function selectedBlocks(editor: Editor) {
  const {
    doc,
    selection: { from, to },
  } = editor.state;
  const first = Math.min(doc.resolve(from).index(0), doc.childCount - 1);
  const last = Math.min(doc.resolve(Math.max(from, to - 1)).index(0), doc.childCount - 1);
  return { first, last };
}

export function shiftSection(blocks: Blocks, index: number, direction: number) {
  const { level, end } = blocks[index];
  if (direction === 1) {
    const next = blocks[end];
    return next?.level === level ? next.end : -1;
  }
  for (let i = index - 1; i >= 0; i--) {
    if (blocks[i].level === level) return i;
    if (blocks[i].level && blocks[i].level < level) break;
  }
  return -1;
}

export type Action = { move: number } | { convert: number } | "duplicate" | "delete";

export function editBlocks(
  editor: Editor,
  doc: PMNode,
  first: number,
  end: number,
  action: Action
) {
  if (
    editor.isDestroyed ||
    !editor.isEditable ||
    editor.view.composing ||
    editor.state.doc !== doc ||
    first < 0 ||
    first >= end ||
    end > doc.childCount
  )
    return false;
  const blocks = blocksOf(doc);
  const at = (index: number) => boundary(doc, blocks, index);
  const from = at(first),
    to = at(end);
  const fragment = doc.content.cut(from, to);
  const tr = closeHistory(editor.state.tr);
  let target = from;
  if (action === "delete") {
    tr.delete(from, to);
  } else if (action === "duplicate") {
    if (hasPendingMediaUploads({ type: "doc", content: fragment.toJSON() })) return false;
    const clone = (node: PMNode): PMNode => {
      if (node.isText) return node;
      const attrs =
        node.type.name === "heading"
          ? { ...node.attrs, id: null, "data-toc-id": null }
          : node.attrs;
      return node.type.createChecked(
        attrs,
        Fragment.fromArray(node.content.content.map(clone)),
        node.marks
      );
    };
    tr.insert(to, fragment.content.map(clone));
    target = to;
  } else if ("move" in action) {
    const { move } = action;
    if (
      !Number.isInteger(move) ||
      move < 0 ||
      move > blocks.length ||
      (move >= first && move <= end)
    )
      return false;
    // Replace just the affected siblings. A single step keeps undo atomic.
    const dest = at(move);
    if (dest < from) {
      tr.replaceWith(dest, to, fragment.append(doc.content.cut(dest, from)));
      target = dest;
    } else {
      tr.replaceWith(from, dest, doc.content.cut(to, dest).append(fragment));
      target = dest - fragment.size;
    }
  } else {
    const level = action.convert;
    if (![0, 1, 2, 3].includes(level)) return false;
    const type = level ? editor.schema.nodes.heading : editor.schema.nodes.paragraph;
    for (const { node, pos } of blocks.slice(first, end)) {
      if (!["paragraph", "heading"].includes(node.type.name) || !type.validContent(node.content))
        return false;
      tr.setNodeMarkup(pos, type, { ...node.attrs, level });
    }
  }
  if (tr.doc.eq(doc)) return false;
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(target, tr.doc.content.size))));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}
