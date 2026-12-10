"use client";

import { Surface, Typography } from "@heroui/react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useCallback, useEffect, useState } from "react";

import { discardPendingImageFile, getPendingImageFile } from "../storage/pending-files";
import { ImageUploader } from "../components/image-uploader";

/**
 * Placeholder node view: HeroUI DropZone → existing file API → committed `image` node.
 */
export function ImageUploadView({ editor, getPos, node, deleteNode }: NodeViewProps) {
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

      editor.commands.insertContentAt(
        { from: pos, to: pos + current.nodeSize },
        { type: "image", attrs: { src: url, alt: "" } },
        { updateSelection: false }
      );
    },
    [editor, getPos, node]
  );

  if (!editor.isEditable) {
    return (
      <NodeViewWrapper contentEditable={false}>
        <Surface
          variant="secondary"
          className="flex min-h-32 items-center justify-center rounded-2xl px-4"
        >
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
