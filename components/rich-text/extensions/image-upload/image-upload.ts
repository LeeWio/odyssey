import { ReactNodeViewRenderer } from "@tiptap/react";

import { clearPendingImageFiles } from "./storage/pending-files";
import { ImageUploadSchema } from "./schema/image-upload-schema";
import { ImageUploadView } from "./views/image-upload-view";

export const ImageUpload = ImageUploadSchema.extend({
  onDestroy() {
    clearPendingImageFiles(this.editor);
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageUploadView);
  },
});
