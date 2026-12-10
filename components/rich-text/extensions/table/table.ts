import type { TableKitOptions as NativeTableKitOptions } from "@tiptap/extension-table";
import { columnResizing, columnResizingPluginKey } from "@tiptap/pm/tables";
import { exitTable, leaveCellSelection } from "./commands/keyboard";
import { tableActiveCell } from "./plugins/active-cell";
import { tableClipboardPlugin, type TablePasteFailure } from "./plugins/clipboard";
import { tableResizeInteractions } from "./plugins/resize";
import { tableSelectionHighlight } from "./plugins/selection-highlight";
import { TableSchemaKit } from "./schema/table-schema";

export interface TableKitOptions extends NativeTableKitOptions {
  onPasteRejected?: (failure: TablePasteFailure) => void;
}

export const TableKit = TableSchemaKit.extend<TableKitOptions>({
  addExtensions() {
    const onRejected = this.options.onPasteRejected;
    return (this.parent?.() ?? []).map((extension) => {
      if (extension.name !== "table") return extension;

      return extension.extend({
        addKeyboardShortcuts() {
          return {
            ...this.parent?.(),
            Escape: () => leaveCellSelection(this.editor),
            "Mod-Enter": () => exitTable(this.editor),
            "Mod-Shift-Enter": () => exitTable(this.editor, true),
          };
        },
        addProseMirrorPlugins() {
          const native = this.parent?.() ?? [];
          // Tiptap omits resizing when an editor starts disabled (for example,
          // while a modal loads a draft). Keep the native, editability-guarded
          // plugin registered so setEditable(true) can enable it without remounting.
          if (
            this.options.resizable &&
            !native.some((plugin) => plugin.spec.key === columnResizingPluginKey)
          )
            native.unshift(
              columnResizing({
                handleWidth: this.options.handleWidth,
                cellMinWidth: this.options.cellMinWidth,
                defaultCellMinWidth: this.options.cellMinWidth,
                View: null,
                lastColumnResizable: this.options.lastColumnResizable,
              })
            );
          return [
            tableSelectionHighlight(),
            tableResizeInteractions(this.editor),
            tableClipboardPlugin(onRejected),
            ...native,
            tableActiveCell(),
          ];
        },
      });
    });
  },
}).configure({
  table: {
    HTMLAttributes: {
      class: "w-full max-w-full border-collapse",
    },
    handleWidth: 5,
    resizable: true,
  },
});

export default TableKit;
