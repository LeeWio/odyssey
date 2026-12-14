import { mediaSource } from "../media/utils/media-source";
import { canEmbedYoutubeUrl } from "../media/utils/youtube-url";
import { normalizeLinkUrl } from "../../utils/link-utils";

// A template keeps clipboard resources inert and preserves table fragments.
function filteredTemplate(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const doc = template.content;
  for (const element of doc.querySelectorAll("img[src], audio[src], source[src], iframe")) {
    const src = element.getAttribute("src") ?? "";
    if (!mediaSource(src) || (element.matches("iframe") && !canEmbedYoutubeUrl(src))) {
      element.remove();
    }
  }
  for (const link of doc.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href")!;
    if (link.hasAttribute("data-attachment")) {
      const src = mediaSource(link.getAttribute("src") ?? href);
      if (src && mediaSource(href)) {
        link.setAttribute("src", src);
        link.setAttribute("href", src);
        continue;
      }
    } else {
      const normalized = normalizeLinkUrl(href);
      if (normalized) {
        link.setAttribute("href", normalized);
        continue;
      }
    }
    link.replaceWith(...link.childNodes);
  }
  return template;
}

export function cleanClipboardHTML(html: string): string {
  if (!/<(?:img|audio|source|iframe|a)\b/i.test(html)) return html;
  return filteredTemplate(html).innerHTML;
}

/** Prefer the original URL of clipboard images (a file may be a flattened GIF). */
export function inspectFileClipboard(html?: string) {
  if (!html?.trim() || typeof document === "undefined") {
    return { html: "", imageUrls: [], hasRichContent: false };
  }
  const template = filteredTemplate(html);
  const content = template.content;
  const imageUrls = Array.from(content.querySelectorAll("img[src]"), (image) =>
    image.getAttribute("src")!
  );
  const hasRichContent = Boolean(
    content.textContent?.trim() || content.querySelector("iframe, video, audio, object, embed")
  );
  return { html: template.innerHTML, imageUrls, hasRichContent };
}

export function extractImageUrlsFromHtml(html?: string) {
  return inspectFileClipboard(html).imageUrls;
}

export function htmlHasRichNonImageContent(html?: string) {
  return inspectFileClipboard(html).hasRichContent;
}
