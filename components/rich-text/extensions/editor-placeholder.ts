import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const DOCUMENT_PLACEHOLDER_PARENTS = new Set(["doc", "column", "callout", "detailsContent"]);

/**
 * HeroUI RichTextEditor always registers Tiptap Placeholder with a document-wide
 * label. That decoration lands on whichever empty textblock holds the selection,
 * including code, table cells, and list items, and its float paints over the node.
 * This extension uses the same plugin key so it replaces that registration, and
 * keeps the label on article-surface paragraphs only.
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
            if (!label || !this.editor.isEditable) return null;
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
