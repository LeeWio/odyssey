import { type Editor, Extension } from "@tiptap/core";
import { Plugin, PluginKey, Selection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { blocksOf } from "./commands/blocks";

export const folds = new PluginKey<DecorationSet>("writingFolds");

export const WritingFolds = Extension.create({
  name: "writingFolds",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: folds,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const pos = tr.getMeta(folds) as number | undefined;
            if (pos === undefined) {
              if (old === DecorationSet.empty) return old;
              // Outside edits keep their folds. Reveal a fold before editing its structure
              // or navigating to its body (including via the jump menu).
              let mapped = old;
              for (let i = 0; i < tr.mapping.maps.length; i++) {
                const map = tr.mapping.maps[i];
                let touched = false;
                map.forEach((from, to) => {
                  if (mapped.find(from, to).length) touched = true;
                });
                if (touched) return DecorationSet.empty;
                mapped = mapped.map(tr.mapping.slice(i, i + 1), tr.docs[i + 1] ?? tr.doc);
              }
              if (
                (tr.selectionSet || tr.docChanged) &&
                mapped.find(tr.selection.from, tr.selection.to, (spec) => spec.body).length
              )
                return DecorationSet.empty;
              return mapped;
            }
            const collapsed = new Set(
              old.find(undefined, undefined, (spec) => spec.heading).map((item) => item.from)
            );
            if (collapsed.has(pos)) collapsed.delete(pos);
            else collapsed.add(pos);
            const decorations: Decoration[] = [];
            let until = 0;
            blocksOf(tr.doc).forEach(({ node, pos, level, end }, index) => {
              const close = level && collapsed.has(pos);
              if (index < until)
                decorations.push(
                  Decoration.node(pos, pos + node.nodeSize, { class: "hidden!" }, { body: true })
                );
              if (close) {
                decorations.push(
                  Decoration.node(
                    pos,
                    pos + node.nodeSize,
                    { class: "after:content-['…'] after:ms-2 after:text-muted" },
                    { heading: true }
                  )
                );
                until = Math.max(until, end);
              }
            });
            return DecorationSet.create(tr.doc, decorations);
          },
        },
        props: {
          decorations: (state) =>
            this.editor.options.editable ? folds.getState(state) : DecorationSet.empty,
        },
      }),
    ];
  },
});

export function toggleFold(editor: Editor, pos: number) {
  if (editor.isDestroyed || !editor.isEditable || editor.view.composing) return;
  const { tr, doc } = editor.state;
  if (doc.nodeAt(pos)?.type.name !== "heading") return;
  tr.setSelection(Selection.near(doc.resolve(pos + 1)))
    .setMeta(folds, pos)
    .setMeta("addToHistory", false);
  editor.view.dispatch(tr.scrollIntoView());
}
