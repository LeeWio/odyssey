import { ReactNodeViewRenderer } from "@tiptap/react";

import { AudioSchema } from "./schema/audio-schema";
import { MediaNodeView } from "./views/media-node-view";

export const Audio = AudioSchema.extend({
  addNodeView() {
    return ReactNodeViewRenderer(MediaNodeView);
  },
});
