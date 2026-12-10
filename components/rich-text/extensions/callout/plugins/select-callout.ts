import { NodeSelection, Plugin } from "@tiptap/pm/state";

export function selectCalloutPlugin() {
  return new Plugin({
    props: {
      handleClickOn(view, _pos, node, nodePos, event) {
        if (!view.editable || node.type.name !== "callout" || !(event.target instanceof Element))
          return false;
        const root = view.nodeDOM(nodePos);
        const target = event.target;
        if (
          target !== root &&
          !(
            target.closest("[data-callout-label]") &&
            target.closest('[data-type="callout"]') === root
          )
        )
          return false;
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)));
        view.focus();
        return true;
      },
    },
  });
}
