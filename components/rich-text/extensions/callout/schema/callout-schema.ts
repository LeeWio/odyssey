import { surfaceVariants } from "@heroui/styles";
import { createBlockMarkdownSpec, Node } from "@tiptap/core";
import { calloutKind, labelLanguage } from "../utils/callout-attributes";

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

const markdown = createBlockMarkdownSpec({
  nodeName: "callout",
  allowedAttributes: ["kind", "language"],
});

export const CalloutSchema = Node.create({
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
