import { Plugin } from "@tiptap/pm/state";
import { columnResizingPluginKey, CellSelection, cellAround, inSameTable } from "@tiptap/pm/tables";

/** Keep native cell selection semantics, using cell-local highlight inheritance for its visuals. */
class TableRangeSelection extends CellSelection {
  visible = true;
}

export function tableSelectionHighlight() {
  return new Plugin({
    props: {
      handleDOMEvents: {
        /**
         * HeroUI Pro 1.1 can let its editor host consume the initial table
         * mousedown before the native table plugin installs its drag listener.
         * Keep a small fallback listener so dragging across cells still creates
         * a CellSelection, including when the anchor cell is empty.
         */
        mousedown(view, event) {
          // The native resize plugin owns a press on the column boundary.
          // A second drag listener would also select the adjacent cell.
          if ((columnResizingPluginKey.getState(view.state)?.activeHandle ?? -1) >= 0) return false;
          if (
            event.button !== 0 ||
            event.shiftKey ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey
          )
            return false;

          const target = document
            .elementsFromPoint(event.clientX, event.clientY)
            .find((element) => element.matches("td,th"));
          if (!target) return false;

          const anchor = cellAround(view.state.doc.resolve(view.posAtDOM(target, 0)));
          if (!anchor) return false;

          let dragging = false;
          const root = view.root;
          const move = (event: Event) => {
            if (!(event instanceof MouseEvent)) return;
            const moveEvent = event;
            const headElement = document
              .elementsFromPoint(moveEvent.clientX, moveEvent.clientY)
              .find((element) => element.matches("td,th"));
            if (!headElement) return;

            let head;
            try {
              head = cellAround(view.state.doc.resolve(view.posAtDOM(headElement, 0)));
            } catch {
              return;
            }
            if (!head || !inSameTable(anchor, head)) return;
            if (!dragging && head.pos === anchor.pos) return;

            dragging = true;
            moveEvent.preventDefault();
            const selection = new CellSelection(anchor, head);
            if (!view.state.selection.eq(selection)) {
              view.dispatch(view.state.tr.setSelection(selection));
            }
          };
          const stop = () => {
            root.removeEventListener("mousemove", move);
            root.removeEventListener("mouseup", stop);
            root.removeEventListener("dragstart", stop);
          };

          root.addEventListener("mousemove", move);
          root.addEventListener("mouseup", stop);
          root.addEventListener("dragstart", stop);
          return false;
        },
      },
      attributes: (state): Record<string, string> =>
        state.selection instanceof CellSelection ? { "data-table-cell-selection": "" } : {},
    },
    appendTransaction(_transactions, _previous, state) {
      const selected = state.selection;
      if (!(selected instanceof CellSelection) || selected instanceof TableRangeSelection)
        return null;
      // Public Selection.visible avoids the native wildcard ::selection rule and its
      // whole-editor style invalidation. CSS hides this range through cell-local highlight inheritance.
      return state.tr
        .setSelection(new TableRangeSelection(selected.$anchorCell, selected.$headCell))
        .setMeta("addToHistory", false);
    },
  });
}
