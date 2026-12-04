import { ReactNodeViewRenderer } from "@tiptap/react";

import { imageReplacements } from "./image-replacement";
import { ImageSchema } from "./image-schema";
import { ImageView } from "./components/ImageView";

export const Image = ImageSchema.extend({
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), imageReplacements()];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
});

export default Image;
