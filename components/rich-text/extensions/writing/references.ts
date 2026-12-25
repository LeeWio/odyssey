import { Extension, type Editor } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { TextSelection } from "@tiptap/pm/state";

const valid = (id: unknown): id is string =>
  typeof id === "string" && /^note-(ref|body)-[\da-f-]{36}$/.test(id);
export const ReferenceAnchors = Extension.create({
  name: "referenceAnchors",
  addGlobalAttributes() {
    return [
      {
        types: ["link"],
        attributes: {
          noteAnchor: {
            default: null,
            parseHTML: (element) => (valid(element.id) ? element.id : null),
            renderHTML: (attrs) => (valid(attrs.noteAnchor) ? { id: attrs.noteAnchor } : {}),
          },
        },
      },
    ];
  },
});

// Store normal links and text so old readers still expose both citations.
export function insertReference(editor: Editor, text: string) {
  if (editor.isDestroyed || !editor.isEditable || editor.view.composing || !text.trim())
    return false;
  const { schema, selection } = editor.state;
  const point = selection.$to.parent.isTextblock
    ? selection.$to
    : TextSelection.findFrom(selection.$to, -1, true)?.$to;
  if (!point || !point.parent.type.allowsMarkType(schema.marks.link)) return false;
  const id = crypto.randomUUID();
  const ref = "note-ref-" + id,
    body = "note-body-" + id;
  const number = 1 + referenceCount(editor);
  const link = (name: string, target: string, label: string) =>
    schema.text(label, [
      schema.marks.link.create({ noteAnchor: name, href: "#" + target, target: null }),
    ]);
  const marker = link(ref, body, "[" + number + "]");
  const item = schema.nodes.paragraph.createChecked(null, [
    link(body, ref, "↑ " + number),
    schema.text(" " + text.trim()),
  ]);
  const tr = closeHistory(editor.state.tr);
  tr.insert(point.pos, marker);
  tr.insert(tr.doc.content.size, item);
  tr.doc.check();
  tr.setSelection(TextSelection.create(tr.doc, point.pos + marker.nodeSize));
  tr.setStoredMarks([]);
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

function referenceCount(editor: Editor) {
  let last = 0;
  editor.state.doc.descendants((node) => {
    if (node.marks.some((m) => m.attrs.noteAnchor?.toString().startsWith("note-ref-"))) {
      last = Math.max(last, Number(node.text?.match(/^\[(\d{1,6})\]$/)?.[1]) || 0);
    }
  });
  return last;
}
