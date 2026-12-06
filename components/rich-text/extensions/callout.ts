import { surfaceVariants } from "@heroui/styles";
import { createBlockMarkdownSpec, findParentNode, Node, type Editor } from "@tiptap/core";

import { NodeRange } from "@tiptap/pm/model";
import { Plugin, NodeSelection, type Selection } from "@tiptap/pm/state";
import { liftTarget } from "@tiptap/pm/transform";

export const CALLOUT_KINDS = ["note", "tip", "warning"] as const;
type CalloutKind = (typeof CALLOUT_KINDS)[number];
type CalloutLanguage = "zh" | "en";

const labels = {
  en: { note: "Note", tip: "Tip", warning: "Warning" },
  zh: { note: "备注", tip: "建议", warning: "警告" },
};

// The same Surface recipe renders in ProseMirror, exported HTML and the static reader.
const appearance = {
  note: {
    tone: "[--callout-tone:var(--accent-soft-foreground)]",
    icon: "mask-[url(@gravity-ui/icons/svgs/circle-info.svg)]",
  },
  tip: {
    tone: "[--callout-tone:#62733e] dark:[--callout-tone:#b9cb91]",
    icon: "mask-[url(@gravity-ui/icons/svgs/comments.svg)]",
  },
  warning: {
    tone: "[--callout-tone:var(--warning-soft-foreground)]",
    icon: "mask-[url(@gravity-ui/icons/svgs/triangle-exclamation.svg)]",
  },
} as const;

export function calloutKind(value: unknown): CalloutKind {
  return value === "warning" || value === "tip" ? value : "note";
}

function labelLanguage(locale: unknown): CalloutLanguage {
  return typeof locale === "string" && /^zh(?:-|$)/i.test(locale) ? "zh" : "en";
}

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

const markdown = createBlockMarkdownSpec({
  nodeName: "callout",
  allowedAttributes: ["kind", "language"],
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      kind: { default: "note", parseHTML: (el) => calloutKind(el.getAttribute("data-kind")) },
      language: {
        default: "en",
        parseHTML: (el) => labelLanguage(el.getAttribute("data-label-lang")),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="callout"]',
        contentElement: (el) =>
          el.querySelector<HTMLElement>(
            ":scope > [data-callout-content] > [data-callout-body], :scope > [data-callout-body]"
          ) ?? el,
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleClickOn(view, _pos, node, nodePos, event) {
            if (
              !view.editable ||
              node.type.name !== "callout" ||
              !(event.target instanceof Element)
            )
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
            view.dispatch(
              view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos))
            );
            view.focus();
            return true;
          },
        },
      }),
    ];
  },

  renderHTML({ node }) {
    const kind = calloutKind(node.attrs.kind);
    const language = labelLanguage(node.attrs.language);
    const { tone, icon } = appearance[kind];
    return [
      "div",
      {
        "data-type": "callout",
        "data-kind": kind,
        "data-label-lang": language,
        role: "note",
        class: surfaceVariants({
          variant: "default",
          class: `${tone} rounded-3xl bg-[color-mix(in_oklab,var(--surface),var(--callout-tone)_12%)]! px-5 py-4 sm:px-6 sm:py-5`,
        }),
      },
      [
        "div",
        {
          "data-callout-label": "",
          lang: language,
          contenteditable: "false",
          class:
            "mb-2 flex w-fit items-center gap-2.5 text-base leading-6 font-semibold text-(--callout-tone) select-none",
        },
        [
          "span",
          {
            "data-callout-indicator": "",
            "aria-hidden": "true",
            class: `size-5 shrink-0 bg-current mask-contain mask-center mask-no-repeat ${icon}`,
          },
        ],
        labels[language][kind],
      ],
      ["div", { "data-callout-body": "", class: "min-w-0" }, 0],
    ];
  },

  ...markdown,
  parseMarkdown(token, helpers) {
    if (token.tokens?.length) return markdown.parseMarkdown(token, helpers);
    return helpers.createNode("callout", token.attributes, [{ type: "paragraph" }]);
  },
});
