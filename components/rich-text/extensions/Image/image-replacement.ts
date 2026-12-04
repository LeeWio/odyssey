import { isNodeSelection, type Editor } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const replacements = new PluginKey<DecorationSet>("image-replacements");
type Change = { add: Decoration } | { remove: symbol };

export const imageReplacements = () =>
  new Plugin<DecorationSet>({
    key: replacements,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, previous) {
        const next = previous.map(tr.mapping, tr.doc);
        const change: Change | undefined = tr.getMeta(replacements);
        if (!change) return next;
        if ("add" in change) return next.add(tr.doc, [change.add]);
        return next.remove(next.find(undefined, undefined, (spec) => spec.id === change.remove));
      },
    },
    props: { decorations: (state) => replacements.getState(state) },
  });

export function selectedImageIsReplacing(state: EditorState) {
  const { selection } = state;
  return (
    isNodeSelection(selection) &&
    selection.node.type.name === "image" &&
    Boolean(
      replacements
        .getState(state)
        ?.find(selection.from, selection.to)
        .some((marker) => marker.from === selection.from)
    )
  );
}

// A node decoration moves with surrounding edits and disappears when its image is deleted.
// Nothing about the file picker or request is serialized into an article or its undo history.
export function beginImageReplacement(editor: Editor) {
  const { selection, tr } = editor.state;
  if (
    !editor.isEditable ||
    !isNodeSelection(selection) ||
    selection.node.type.name !== "image" ||
    selectedImageIsReplacing(editor.state)
  )
    return null;
  const id = Symbol();
  const marker = Decoration.node(
    selection.from,
    selection.to,
    { "aria-busy": "true" },
    { id, src: selection.node.attrs.src }
  );
  editor.view.dispatch(tr.setMeta(replacements, { add: marker }));
  return id;
}

export function finishImageReplacement(editor: Editor, id: symbol, src?: string) {
  if (editor.isDestroyed) return;
  const marker = replacements
    .getState(editor.state)
    ?.find(undefined, undefined, (spec) => spec.id === id)[0];
  if (!marker) return;
  const { tr } = editor.state;
  const node = tr.doc.nodeAt(marker.from);
  if (
    src &&
    editor.isEditable &&
    node?.type.name === "image" &&
    node.attrs.src === marker.spec.src
  ) {
    closeHistory(tr).setNodeAttribute(marker.from, "src", src);
  }
  editor.view.dispatch(tr.setMeta(replacements, { remove: id }));
}
