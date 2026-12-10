import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { CellSelection } from "@tiptap/pm/tables";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const activeCellKey = new PluginKey("table-active-cell");

function activeCellDecoration(state: EditorState) {
  const selection = state.selection;
  if (selection instanceof CellSelection) return DecorationSet.empty;

  const $from = selection.$from;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const role = $from.node(depth).type.spec.tableRole;
    if (role !== "cell" && role !== "header_cell") continue;

    const pos = $from.before(depth);
    const node = $from.node(depth);
    return DecorationSet.create(state.doc, [
      Decoration.node(pos, pos + node.nodeSize, { class: "table-cell-active" }),
    ]);
  }

  return DecorationSet.empty;
}

export function tableActiveCell() {
  return new Plugin({
    key: activeCellKey,
    props: {
      decorations: (state) => activeCellDecoration(state),
      handleClick(view, pos, event) {
        if (!view.editable || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey)
          return false;
        const element = event.target instanceof Element ? event.target : null;
        if (!element || !element.matches("p, th, td")) return false;
        const cell = element.closest("th, td");
        if (!cell) return false;

        // A single click should leave a band selection immediately,
        // even before the browser delivers its selectionchange event.
        const caret = TextSelection.near(view.state.doc.resolve(pos));
        if (!(caret instanceof TextSelection) || !cell.contains(view.domAtPos(caret.from).node))
          return false;
        view.dispatch(view.state.tr.setSelection(caret).setMeta("pointer", true));
        view.focus();
        return true;
      },
    },
  });
}
