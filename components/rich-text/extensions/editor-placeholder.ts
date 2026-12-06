import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const DOCUMENT_PLACEHOLDER_PARENTS = new Set(["doc", "column", "callout", "detailsContent"]);

/**
 * HeroUI RichTextEditor always registers Tiptap Placeholder with a document-wide
 * label. That decoration lands on whichever empty textblock holds the selection,
 * including code, table cells, and list items, and its float paints over the node.
 * This extension uses the same plugin key so it replaces that registration.
 * The label belongs only to an article that is still empty. A code block, image,
 * table, or any other content hides it, including the trailing empty paragraph.
 */
export const EditorPlaceholder = Extension.create<{ placeholder: string }>({
  name: "placeholder",

  addOptions() {
    return { placeholder: "" };
  },

  addProseMirrorPlugins() {
    const label = this.options.placeholder;
    return [
      new Plugin({
        key: new PluginKey("placeholder"),
        props: {
          decorations: (state) => {
            if (!label || !this.editor.isEditable || documentHasContent(state.doc)) return null;
            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name !== "paragraph" || node.content.size > 0) return;
              const parentNode = state.doc.resolve(pos).parent;
              if (!DOCUMENT_PLACEHOLDER_PARENTS.has(parentNode.type.name)) return;
              decorations.push(
                Decoration.node(pos, pos + node.nodeSize, {
                  class: "is-empty",
                  "data-placeholder": label,
                })
              );
            });
            return decorations.length ? DecorationSet.create(state.doc, decorations) : null;
          },
        },
      }),
    ];
  },
});

const STRUCTURAL_NODES = new Set([
  "doc",
  "paragraph",
  "column",
  "columns",
  "callout",
  "details",
  "detailsContent",
  "detailsSummary",
]);

function documentHasContent(doc: {
  descendants: (
    callback: (node: {
      isText: boolean;
      text?: string | null;
      type: { name: string };
    }) => boolean | void
  ) => void;
}) {
  let hasContent = false;
  doc.descendants((node) => {
    if (node.isText) {
      if (node.text?.trim()) hasContent = true;
      return;
    }
    if (!STRUCTURAL_NODES.has(node.type.name)) hasContent = true;
    return !hasContent;
  });
  return hasContent;
}
