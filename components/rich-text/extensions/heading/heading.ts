import { Extension, mergeAttributes } from "@tiptap/core";
import TiptapHeading, { type Level } from "@tiptap/extension-heading";

export const HEADING_LEVELS = [1, 2, 3] as const satisfies readonly Level[];

export type HeadingLevel = (typeof HEADING_LEVELS)[number];

/** Levels outside the supported range render and persist as the first level. */
export function clampHeadingLevel(level: number): HeadingLevel {
  return HEADING_LEVELS.includes(level as HeadingLevel)
    ? (level as HeadingLevel)
    : HEADING_LEVELS[0];
}

/**
 * Shared heading node for the editor and the reader.
 * Visual rhythm comes from the shared HeroUI Prose adapter.
 */
export const Heading = TiptapHeading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: { default: null, parseHTML: (element) => element.id || null },
      "data-toc-id": {
        default: null,
        parseHTML: (element) => element.dataset.tocId || null,
      },
    };
  },
  renderHTML({ node, HTMLAttributes }) {
    const level = clampHeadingLevel(Number(node.attrs.level));

    return [`h${level}`, mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },
}).configure({ levels: [...HEADING_LEVELS] });

/**
 * Attributes used by the table of contents when HeroUI's RichTextEditor
 * supplies the heading node itself through its built-in StarterKit.
 */
export const HeadingAttributes = Extension.create({
  name: "headingAttributes",

  addGlobalAttributes() {
    return [
      {
        types: ["heading"],
        attributes: {
          id: {
            default: null,
            parseHTML: (element: HTMLElement) => element.id || null,
            renderHTML: (attributes: Record<string, unknown>) =>
              attributes.id ? { id: attributes.id } : {},
          },
          "data-toc-id": {
            default: null,
            parseHTML: (element: HTMLElement) => element.dataset.tocId || null,
            renderHTML: (attributes: Record<string, unknown>) =>
              attributes["data-toc-id"] ? { "data-toc-id": attributes["data-toc-id"] } : {},
          },
        },
      },
    ];
  },
});

export default Heading;
