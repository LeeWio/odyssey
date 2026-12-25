"use client";

import { Surface, Typography } from "@heroui/react";
import { useEditorState, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useCallback, useEffect, useState } from "react";

import { discardPendingImageFile, getPendingImageFile } from "../storage/pending-files";
import { ImageUploader } from "../components/image-uploader";

/**
 * Placeholder node view: HeroUI DropZone → existing file API → committed `image` node.
 */
export function ImageUploadView({ editor, getPos, node, deleteNode }: NodeViewProps) {
  const editable = useEditorState({ editor, selector: ({ editor }) => editor.isEditable });
  const fileKey = typeof node.attrs.fileKey === "string" ? node.attrs.fileKey : null;
  const [pendingFile] = useState(() => (fileKey ? getPendingImageFile(editor, fileKey) : null));

  useEffect(() => {
    if (fileKey) discardPendingImageFile(editor, fileKey);
  }, [editor, fileKey]);

  const commitImage = useCallback(
    (url: string) => {
      if (!url || editor.isDestroyed || !editor.isEditable) return;
      const pos = getPos();
      if (typeof pos !== "number") return;

      const current = editor.state.doc.nodeAt(pos);
      if (current !== node) return;

      // Completing a queued upload updates the inserted block, without
      // introducing extra undo steps for each file in a gallery.
      editor
        .chain()
        .setMeta("addToHistory", !fileKey)
        .insertContentAt(
          { from: pos, to: pos + current.nodeSize },
          { type: "image", attrs: { src: url, alt: "" } },
          { updateSelection: false }
        )
        .run();
    },
    [editor, getPos, node, fileKey]
  );

  if (!editable) {
    return (
      <NodeViewWrapper contentEditable={false}>
        <Surface variant="secondary" className="flex min-h-32 items-center justify-center">
          <Typography color="muted" type="body-sm">
            Image unavailable
          </Typography>
        </Surface>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper contentEditable={false} data-drag-handle>
      <ImageUploader
        initialFile={pendingFile}
        onCancel={() => deleteNode()}
        onUpload={commitImage}
      />
    </NodeViewWrapper>
  );
}
