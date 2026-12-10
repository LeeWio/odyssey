import { ReactNodeViewRenderer } from "@tiptap/react";

import { AttachmentSchema } from "./schema/attachment-schema";
import { MediaNodeView } from "./views/media-node-view";

export const Attachment = AttachmentSchema.extend({
  addNodeView() {
    return ReactNodeViewRenderer(MediaNodeView);
  },
});
