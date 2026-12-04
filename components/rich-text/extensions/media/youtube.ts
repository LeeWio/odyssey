import { nodePasteRule } from "@tiptap/core";
import { Youtube as TiptapYoutube } from "@tiptap/extension-youtube";
import { canEmbedYoutubeUrl } from "../../utils/youtube-url";

export const Youtube = TiptapYoutube.extend({
  addPasteRules() {
    if (!this.options.addPasteHandler) return [];
    return [
      nodePasteRule({
        type: this.type,
        find: (text) => (canEmbedYoutubeUrl(text) ? [{ text, index: 0 }] : []),
        getAttributes: (match) => ({ src: match[0].trim() }),
      }),
    ];
  },
}).configure({
  addPasteHandler: true,
  allowFullscreen: true,
  autoplay: false,
  controls: true,
  height: 480,
  inline: false,
  nocookie: true,
  width: 854,
});
