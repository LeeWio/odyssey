import { findParentNode, type Editor } from "@tiptap/core";
import { NodeRange } from "@tiptap/pm/model";
import { NodeSelection, type Selection } from "@tiptap/pm/state";
import { liftTarget } from "@tiptap/pm/transform";
import { labelLanguage, type CalloutKind } from "../utils/callout-attributes";

export function selectedCallout(selection: Selection) {
  if (selection instanceof NodeSelection && selection.node.type.name === "callout") {
    return { node: selection.node, pos: selection.from };
  }
  const parent = findParentNode((node) => node.type.name === "callout")(selection);
  return parent && selection.to < parent.pos + parent.node.nodeSize ? parent : undefined;
}

export function unwrapCallout(editor: Editor) {
  const { selection, doc } = editor.state;
  const target = selectedCallout(selection);
  if (!target) return false;
  const from = doc.resolve(target.pos + 1);
  const to = doc.resolve(target.pos + target.node.nodeSize - 1);
  const range = new NodeRange(from, to, from.depth);
  const depth = liftTarget(range);
  if (depth !== from.depth - 1) return false;
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.lift(range, depth);
      return true;
    })
    .run();
}

export function setCallout(
  editor: Editor,
  kind: CalloutKind,
  locale: string,
  range?: { from: number; to: number }
) {
  const target = selectedCallout(editor.state.selection);
  if (!target && !editor.can().wrapIn("callout")) return false;
  const chain = editor.chain().focus();
  if (range) chain.deleteRange(range);
  if (target) {
    chain.command(({ tr }) => {
      tr.setNodeAttribute(tr.mapping.map(target.pos), "kind", kind);
      return true;
    });
  } else {
    chain.wrapIn("callout", { kind, language: labelLanguage(locale) });
  }
  const applied = chain.run();
  if (
    applied &&
    (!target || target.node.attrs.kind !== kind) &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const selected = selectedCallout(editor.state.selection);
    const dom = selected && editor.view.nodeDOM(selected.pos);
    if (dom instanceof HTMLElement) {
      dom.querySelector("[data-callout-indicator]")?.animate?.(
        [
          { opacity: 0.6, transform: "scale(0.88)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 150, easing: "ease-out" }
      );
    }
  }
  return applied;
}
