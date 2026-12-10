import { ReactNodeViewRenderer } from "@tiptap/react";

import { imageReplacements } from "./plugins/image-replacement";
import { ImageSchema } from "./schema/image-schema";
import { ImageView } from "./views/image-view";

export const Image = ImageSchema.extend({
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), imageReplacements()];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});
