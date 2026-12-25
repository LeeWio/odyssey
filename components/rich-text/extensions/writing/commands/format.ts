import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { TextSelection } from "@tiptap/pm/state";
import { typographyChanges } from "../utils/text";

const marks = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "textStyle",
  "highlight",
  "subscript",
  "superscript",
]);
const attributes = ["textAlign", "lineHeight", "indent"];

export function copyStyle(editor: Editor) {
  const { selection, storedMarks } = editor.state;
  const { $from, empty } = selection;
  if (
    !(selection instanceof TextSelection) ||
    !["paragraph", "heading"].includes($from.parent.type.name)
  )
    return null;
  const source = empty ? (storedMarks ?? $from.marks()) : ($from.nodeAfter?.marks ?? []);
  return {
    marks: source.filter((mark) => marks.has(mark.type.name)),
    attrs: Object.fromEntries(attributes.map((name) => [name, $from.parent.attrs[name]])),
  };
}

export type Brush = NonNullable<ReturnType<typeof copyStyle>>;

export function paint(editor: Editor, brush: Brush) {
  if (editor.isDestroyed || !editor.isEditable || editor.view.composing) return false;
  const { selection, doc, tr, schema } = editor.state;
  if (!(selection instanceof TextSelection)) return false;
  const { from, to, empty } = selection;
  closeHistory(tr);
  let applicable = false;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!["paragraph", "heading"].includes(node.type.name)) return !node.type.spec.code;
    applicable = true;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...brush.attrs });
    if (!empty)
      node.forEach((child, offset) => {
        if (!child.isText || child.marks.some((mark) => mark.type.spec.code)) return;
        const start = pos + 1 + offset,
          a = Math.max(from, start),
          b = Math.min(to, start + child.nodeSize);
        if (a >= b) return;
        for (const name of marks) if (schema.marks[name]) tr.removeMark(a, b, schema.marks[name]);
        for (const mark of brush.marks) tr.addMark(a, b, mark);
      });
    return false;
  });
  if (!applicable) return false;
  if (empty)
    tr.setStoredMarks([
      ...selection.$from.marks().filter((mark) => !marks.has(mark.type.name)),
      ...brush.marks,
    ]);
  editor.view.dispatch(tr);
  return true;
}

export function applyTypography(editor: Editor, doc: PMNode, changes = typographyChanges(doc)) {
  if (editor.isDestroyed || !editor.isEditable || editor.view.composing || editor.state.doc !== doc)
    return false;
  const tr = closeHistory(editor.state.tr);
  for (const { from, before, after } of [...changes].reverse()) {
    const end = from + before.length;
    if (!after) tr.delete(from, end);
    else tr.replaceWith(from, end, editor.schema.text(after, doc.nodeAt(from)?.marks));
  }
  if (!tr.docChanged) return false;
  editor.view.dispatch(tr);
  return true;
}
