import { ReactNodeViewRenderer } from "@tiptap/react";

import { AudioSchema } from "./schema/audio-schema";
import { MediaNodeView } from "./views/media-node-view";

export const Audio = AudioSchema.extend({
  addNodeView() {
    return ReactNodeViewRenderer(MediaNodeView, {
      stopEvent: ({ event }) =>
        event.target instanceof Element &&
        Boolean(event.target.closest("[data-audio-controls], a, button, input")) &&
        !/^(drag|drop|paste)/.test(event.type),
    });
  },
});
