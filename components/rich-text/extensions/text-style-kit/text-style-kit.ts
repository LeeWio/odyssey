import { TextStyleKit as TiptapTextStyleKit } from "@tiptap/extension-text-style";
import { DocumentLineHeight, LINE_HEIGHT_BLOCKS } from "./schema/document-line-height";

export const TextStyleKit = TiptapTextStyleKit.extend({
  addExtensions() {
    return [
      ...(this.parent?.() ?? []),
      DocumentLineHeight.configure({ types: ["textStyle", ...LINE_HEIGHT_BLOCKS] }),
    ];
  },
}).configure({ lineHeight: false });
