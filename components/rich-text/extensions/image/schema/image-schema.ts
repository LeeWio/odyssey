import { Image as TiptapImage } from "@tiptap/extension-image";

import {
  IMAGE_DEFAULT_ALIGNMENT,
  IMAGE_DEFAULT_WIDTH_PERCENT,
  normalizeImageAlignment,
  normalizeImageWidthPercent,
} from "../utils/attributes";

function escapeHTMLAttribute(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Committed image node (schema name stays `image` for existing documents).
 * Upload placeholders use the separate `imageUpload` node — see image-upload/.
 */
export const ImageSchema = TiptapImage.extend({
  group: "block",
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      alignment: {
        default: IMAGE_DEFAULT_ALIGNMENT,
        parseHTML: (element) => normalizeImageAlignment(element.getAttribute("data-alignment")),
        renderHTML: (attributes) => ({
          "data-alignment": normalizeImageAlignment(attributes.alignment),
        }),
      },
      widthPercent: {
        default: IMAGE_DEFAULT_WIDTH_PERCENT,
        parseHTML: (element) =>
          normalizeImageWidthPercent(element.getAttribute("data-width-percent")),
        renderHTML: (attributes) => ({
          "data-width-percent": normalizeImageWidthPercent(attributes.widthPercent),
        }),
      },
      caption: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-caption") ?? "",
        renderHTML: (attributes) =>
          attributes.caption ? { "data-caption": String(attributes.caption) } : {},
      },
    };
  },

  renderMarkdown(node) {
    const src = String(node.attrs?.src ?? "");
    const alt = String(node.attrs?.alt ?? "");
    const title = String(node.attrs?.title ?? "");
    const caption = String(node.attrs?.caption ?? "");
    const alignment = normalizeImageAlignment(node.attrs?.alignment);
    const widthPercent = normalizeImageWidthPercent(node.attrs?.widthPercent);
    const needsExtendedHTML =
      Boolean(caption) ||
      alignment !== IMAGE_DEFAULT_ALIGNMENT ||
      widthPercent !== IMAGE_DEFAULT_WIDTH_PERCENT;

    if (!needsExtendedHTML) {
      return title ? `![${alt}](${src} "${title}")` : `![${alt}](${src})`;
    }

    const attributes = [
      `src="${escapeHTMLAttribute(src)}"`,
      `alt="${escapeHTMLAttribute(alt)}"`,
      title ? `title="${escapeHTMLAttribute(title)}"` : "",
      caption ? `data-caption="${escapeHTMLAttribute(caption)}"` : "",
      `data-alignment="${escapeHTMLAttribute(alignment)}"`,
      `data-width-percent="${widthPercent}"`,
    ].filter(Boolean);

    return `<img ${attributes.join(" ")}>`;
  },
}).configure({
  allowBase64: false,
  inline: false,
});
