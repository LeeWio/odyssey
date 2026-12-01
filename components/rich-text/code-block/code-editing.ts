import { FindAndReplacePluginKey } from "@tiptap/extension-find-and-replace";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { CODE_GROUP, CODE_SNIPPET, defaultCodeFileIndex, isCodeText } from "./code-model";
import { createCodeSyntaxPlugin } from "./code-syntax";

declare module "@tiptap/core" {
  interface Storage {
    codeEditing: { scrolls: Map<string, { x: number; y: number }> };
  }
}
export const codeFilesKey = new PluginKey<{
  active: Map<string, string>;
  cursors: Map<string, { anchor: number; head: number }>;
}>("code-files");
export const codeSettingsButtons = new WeakMap<EditorView, HTMLButtonElement>();
export const deferredCodeSelection = new WeakMap<EditorView, string>();
export const newCodeId = () => `code-${crypto.randomUUID()}`;

function codeLineRange(text: string, from: number, to: number) {
  let start = 0;
  let previousEnding: string | undefined;
  let currentEnding: string | undefined;
  let blankLineStart: number | undefined;
  const followingStarts: number[] = [];
  for (const { 0: ending, index } of text.matchAll(/\r\n?|\n/g)) {
    const nextStart = index + ending.length;
    if (nextStart <= from) {
      blankLineStart =
        previousEnding && index === start ? start - previousEnding.length : undefined;
      start = nextStart;
      previousEnding = ending;
      continue;
    }
    currentEnding ??= ending;
    if (nextStart >= to) break;
    followingStarts.push(nextStart);
  }
  return {
    start,
    followingStarts,
    blankLineStart,
    ending: currentEnding ?? previousEnding ?? "\n",
  };
}

export const CodeEditing = Extension.create({
  name: "codeEditing",
  priority: 1000,
  addStorage: () => ({ scrolls: new Map<string, { x: number; y: number }>() }),
  onDestroy() {
    this.storage.scrolls.clear();
  },
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        key: codeFilesKey,
        state: {
          init: () => ({ active: new Map(), cursors: new Map() }),
          apply(tr, previous, oldState) {
            const active = new Map(previous.active),
              cursors = new Map(previous.cursors);
            const explicit = tr.getMeta(codeFilesKey) as
              | {
                  group: string;
                  file: string;
                  remember?: { id: string; anchor: number; head: number };
                }
              | undefined;
            if (explicit) active.set(explicit.group, explicit.file);
            if (explicit?.remember)
              cursors.set(explicit.remember.id, {
                anchor: explicit.remember.anchor,
                head: explicit.remember.head,
              });
            const { $anchor, $head } = tr.selection;
            if (isCodeText($head.parent.type.name) && $head.sameParent($anchor)) {
              cursors.set($head.parent.attrs.codeId, {
                anchor: $anchor.parentOffset,
                head: $head.parentOffset,
              });
              if (
                $head.depth > 1 &&
                $head.node(-1).type.name === CODE_GROUP &&
                (tr.selectionSet || tr.docChanged)
              ) {
                active.set($head.node(-1).attrs.codeId, $head.parent.attrs.codeId);
              }
            }
            if (tr.docChanged) {
              const groups = new Set<string>();
              const before = new Map<string, { node: PMNode; pos: number }>(),
                after = new Map<string, { node: PMNode; pos: number }>();
              oldState.doc.descendants((node, pos) => {
                if (isCodeText(node.type.name)) before.set(node.attrs.codeId, { node, pos });
              });
              tr.doc.descendants((node, pos) => {
                if (node.type.name === CODE_GROUP) groups.add(node.attrs.codeId);
                if (isCodeText(node.type.name)) after.set(node.attrs.codeId, { node, pos });
              });
              for (const [id, cursor] of previous.cursors) {
                // The selected file already has exact current offsets above.
                if (id === $head.parent.attrs.codeId) continue;
                const old = before.get(id),
                  next = after.get(id);
                if (!next) {
                  cursors.delete(id);
                  continue;
                }
                if (old && !old.node.content.eq(next.node.content)) {
                  const map = (offset: number) =>
                    Math.max(
                      0,
                      Math.min(
                        next.node.content.size,
                        tr.mapping.map(old.pos + 1 + offset) - next.pos - 1
                      )
                    );
                  cursors.set(id, { anchor: map(cursor.anchor), head: map(cursor.head) });
                }
              }
              for (const id of active.keys()) if (!groups.has(id)) active.delete(id);
            }
            return { active, cursors };
          },
        },
        appendTransaction(transactions, _old, state) {
          const changed = transactions.some((tr) => tr.docChanged);
          const searching = transactions.some((tr) => tr.getMeta(FindAndReplacePluginKey));
          if (!changed && !searching) return null;
          const seen = new Set<string>(),
            tr = state.tr;
          if (changed)
            state.doc.descendants((node, pos) => {
              if (node.type.name !== CODE_GROUP && !isCodeText(node.type.name)) return;
              if (!node.attrs.codeId || seen.has(node.attrs.codeId))
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, codeId: newCodeId() });
              else seen.add(node.attrs.codeId);
            });
          if (searching) {
            const search = FindAndReplacePluginKey.getState(state);
            const result =
              search?.currentIndex != null ? search.results[search.currentIndex] : undefined;
            if (result) {
              const $match = state.doc.resolve(result.from);
              for (let depth = $match.depth; depth > 1; depth--)
                if (
                  $match.node(depth).type.name === CODE_SNIPPET &&
                  $match.node(depth - 1).type.name === CODE_GROUP
                ) {
                  tr.setMeta(codeFilesKey, {
                    group: $match.node(depth - 1).attrs.codeId,
                    file: $match.node(depth).attrs.codeId,
                  });
                  tr.setMeta("addToHistory", false);
                  break;
                }
            }
          }
          return tr.docChanged || tr.getMeta(codeFilesKey) ? tr : null;
        },
        props: {
          transformPasted(slice) {
            const fresh = (fragment: Fragment): Fragment =>
              Fragment.fromArray(
                Array.from({ length: fragment.childCount }, (_, i) => {
                  const node = fragment.child(i);
                  return node.isText
                    ? node
                    : node.type.create(
                        node.type.name === CODE_GROUP || isCodeText(node.type.name)
                          ? { ...node.attrs, codeId: newCodeId() }
                          : node.attrs,
                        fresh(node.content),
                        node.marks
                      );
                })
              );
            return new Slice(fresh(slice.content), slice.openStart, slice.openEnd);
          },
          decorations(state) {
            const active = codeFilesKey.getState(state)?.active,
              decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name !== CODE_GROUP) return;
              const id = active?.get(node.attrs.codeId);
              const selected =
                Array.from({ length: node.childCount }, (_, i) => node.child(i)).find(
                  (child) => child.attrs.codeId === id
                ) ?? node.maybeChild(defaultCodeFileIndex(node));
              node.forEach((child, offset) => {
                if (child !== selected)
                  decorations.push(
                    Decoration.node(pos + 1 + offset, pos + 1 + offset + child.nodeSize, {
                      class: "hidden!",
                      "aria-hidden": "true",
                    })
                  );
              });
            });
            return DecorationSet.create(state.doc, decorations);
          },
          handleDOMEvents: {
            pointerdown(view) {
              deferredCodeSelection.delete(view);
              return false;
            },
            focus(view) {
              const file = deferredCodeSelection.get(view);
              deferredCodeSelection.delete(view);
              if (file && view.state.selection.$head.parent.attrs.codeId === file) {
                // Apply the restored selection before the browser reports a stale DOM range.
                view.focus();
              }
              return false;
            },
            beforeinput(view, event) {
              const input = event as InputEvent;
              if (
                !view.editable ||
                input.isComposing ||
                input.inputType !== "insertText" ||
                !input.data
              )
                return false;
              const selection = view.dom.ownerDocument.getSelection();
              if (
                !selection?.anchorNode ||
                !selection.focusNode ||
                !view.dom.contains(selection.anchorNode) ||
                !view.dom.contains(selection.focusNode)
              )
                return false;
              let anchor: number, head: number;
              try {
                anchor = view.posAtDOM(selection.anchorNode, selection.anchorOffset);
                head = view.posAtDOM(selection.focusNode, selection.focusOffset);
              } catch {
                return false;
              }
              const from = Math.min(anchor, head),
                to = Math.max(anchor, head);
              const $from = view.state.doc.resolve(from),
                $to = view.state.doc.resolve(to);
              if (!isCodeText($from.parent.type.name) || !$from.sameParent($to)) return false;
              // Read the current DOM range: selectionchange may be queued behind beforeinput.
              // PM still owns the source, the resulting selection and the undo transaction.
              input.preventDefault();
              const tr = view.state.tr.insertText(input.data, from, to);
              tr.setSelection(TextSelection.create(tr.doc, from + input.data.length));
              view.dispatch(tr.scrollIntoView());
              return true;
            },
          },
          handleKeyDown(view, event) {
            if (!view.editable || event.isComposing) return false;
            const { state } = view,
              { $from, $to } = state.selection;
            if (!isCodeText($from.parent.type.name) || !$from.sameParent($to)) return false;
            const text = $from.parent.textContent,
              start = $from.start();
            if (
              event.key === "Enter" &&
              (event.metaKey || event.ctrlKey) &&
              $from.parent.type.name === CODE_SNIPPET
            ) {
              const after = $from.after($from.depth - 1),
                paragraph = state.schema.nodes.paragraph!;
              const tr = state.tr.insert(after, paragraph.create());
              tr.setSelection(TextSelection.create(tr.doc, after + 1));
              event.preventDefault();
              view.dispatch(tr.scrollIntoView());
              return true;
            }
            if (event.key === "Escape") {
              const button = codeSettingsButtons.get(view);
              if (button?.getClientRects().length) {
                event.preventDefault();
                button.focus({ preventScroll: true });
                return true;
              }
            }
            if (event.key === "Enter" && !event.metaKey && !event.ctrlKey && !event.altKey) {
              const line = codeLineRange(text, $from.parentOffset, $from.parentOffset);
              // Keep the standalone block's triple-enter exit for every line-ending style.
              if (
                state.selection.empty &&
                line.start === text.length &&
                $from.parentOffset === text.length &&
                line.blankLineStart !== undefined &&
                !event.shiftKey &&
                $from.parent.type.name === "codeBlock"
              ) {
                return editor
                  .chain()
                  .deleteRange({ from: start + line.blankLineStart, to: $from.pos })
                  .exitCode()
                  .run();
              }
              const indent = text.slice(line.start, $from.parentOffset).match(/^[\t ]*/)?.[0] ?? "";
              event.preventDefault();
              view.dispatch(state.tr.insertText(line.ending + indent).scrollIntoView());
              return true;
            }
            if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) return false;
            event.preventDefault();
            if (state.selection.empty && !event.shiftKey) {
              view.dispatch(state.tr.insertText("  ").scrollIntoView());
              return true;
            }
            const lines = codeLineRange(text, $from.parentOffset, $to.parentOffset);
            const tr = state.tr;
            for (const offset of [lines.start, ...lines.followingStarts]) {
              if (event.shiftKey) {
                const prefix = text.slice(offset, offset + 2);
                const remove = prefix.startsWith("\t")
                  ? 1
                  : (prefix.match(/^ {1,2}/)?.[0].length ?? 0);
                if (remove)
                  tr.delete(
                    tr.mapping.map(start + offset),
                    tr.mapping.map(start + offset + remove)
                  );
              } else tr.insertText("  ", tr.mapping.map(start + offset));
            }
            tr.setSelection(
              TextSelection.create(
                tr.doc,
                tr.mapping.map(state.selection.anchor),
                tr.mapping.map(state.selection.head)
              )
            );
            view.dispatch(tr.scrollIntoView());
            return true;
          },
        },
      }),
      createCodeSyntaxPlugin(),
    ];
  },
});
