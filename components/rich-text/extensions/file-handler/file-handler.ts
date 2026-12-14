import {
  FileHandlePlugin,
  FileHandler as TiptapFileHandler,
  type FileHandlerOptions as TiptapFileHandlerOptions,
} from "@tiptap/extension-file-handler";
import { createNodeFromContent, type Editor, type JSONContent } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { toast } from "@heroui/react";

import { cleanClipboardHTML, inspectFileClipboard } from "./clipboard-html";
import {
  discardPendingImageFile,
  stashPendingImageFile,
} from "../image-upload/storage/pending-files";
import {
  ACCEPTED_AUDIO_TYPES,
  ACCEPTED_IMAGE_TYPES,
  clearMediaUpload,
  inferMediaKind,
  queueMediaUpload,
  validateMediaFile,
  type MediaKind,
} from "../media/storage/media-upload";

export type FileHandlerRejectReason = string;

export type FileHandlerOptions = TiptapFileHandlerOptions & {
  onReject?: (file: File, reason: FileHandlerRejectReason) => void;
};

export const SUPPORTED_MEDIA_MIME_TYPES = [
  ...ACCEPTED_IMAGE_TYPES,
  ...ACCEPTED_AUDIO_TYPES,
] as string[];

function defaultReject(file: File, reason: string) {
  toast.warning(`${file.name}: ${reason}`);
}

function createImageAltText(fileName: string): string {
  const extensionStart = fileName.lastIndexOf(".");
  return extensionStart > 0 ? fileName.slice(0, extensionStart) : fileName;
}

function createMediaPlaceholderNode(editor: Editor, file: File, kind: Exclude<MediaKind, "image">) {
  const uploadId = queueMediaUpload(editor, file, kind);
  return {
    type: kind,
    attrs: {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      uploadId,
    },
  } satisfies JSONContent;
}

/**
 * Insert dropped/pasted files using the ImageUpload placeholder for images
 * and the media upload queue for audio/attachments.
 */
export function insertFilesIntoEditor(
  editor: Editor,
  files: File[],
  options: {
    onReject?: (file: File, reason: string) => void;
    position?: number;
    precedingContent?: JSONContent[];
  } = {}
) {
  if (!editor.isEditable || (!files.length && !options.precedingContent?.length)) return;

  const content: JSONContent[] = [...(options.precedingContent ?? [])];
  const uploadIds: string[] = [];
  const imageFileKeys: string[] = [];
  const onReject = options.onReject;

  for (const file of files) {
    const kind = inferMediaKind(file);
    const validationError = validateMediaFile(file, kind);
    if (validationError) {
      onReject?.(file, validationError);
      continue;
    }

    if (kind === "image") {
      const fileKey = stashPendingImageFile(editor, file);
      imageFileKeys.push(fileKey);
      content.push({ type: "imageUpload", attrs: { fileKey } });
      continue;
    }

    const node = createMediaPlaceholderNode(editor, file, kind);
    uploadIds.push(node.attrs.uploadId);
    content.push(node);
  }

  if (content.length === 0) return;

  let inserted = false;
  try {
    const chain = editor.chain().focus();
    inserted =
      typeof options.position === "number"
        ? chain.insertContentAt(options.position, content).run()
        : chain.insertContent(content).run();
  } finally {
    if (!inserted) {
      imageFileKeys.forEach((key) => discardPendingImageFile(editor, key));
      uploadIds.forEach((id) => clearMediaUpload(editor, id));
    }
  }
}

/**
 * Paste pipeline when `consumePasteEvent` is true (we own the whole event):
 * 1. Rich HTML (text/structure) → insert HTML via schema; also attach non-image files
 * 2. HTML with remote image URLs only → insert committed `image` nodes (skip file blobs)
 * 3. Otherwise → local upload placeholders via `insertFilesIntoEditor`
 */
export function handleFilePaste(
  editor: Editor,
  files: File[],
  htmlContent?: string,
  onReject?: (file: File, reason: string) => void
) {
  if (!editor.isEditable) return;

  const { html, imageUrls, hasRichContent } = inspectFileClipboard(htmlContent);
  if (hasRichContent) {
    const fragment = createNodeFromContent(html, editor.schema, {
      slice: true,
      parseOptions: { preserveWhitespace: "full" },
    });

    const extraFiles = files.filter((file) => !file.type.startsWith("image/"));
    insertFilesIntoEditor(editor, extraFiles, {
      onReject,
      precedingContent: fragment.toJSON() ?? [],
    });
    return;
  }

  if (imageUrls.length > 0) {
    editor
      .chain()
      .focus()
      .insertContent(
        imageUrls.map((src) => ({
          type: "image",
          attrs: { src, alt: "", caption: "", alignment: "center", widthPercent: 100 },
        }))
      )
      .run();
    return;
  }

  insertFilesIntoEditor(editor, files, { onReject });
}

/**
 * Extends TipTap FileHandler so drop/paste go through our upload placeholders.
 * `consumePasteEvent` defaults to true to avoid duplicate nodes from Image /
 * HTML paste rules.
 */
export const FileHandler = TiptapFileHandler.extend<FileHandlerOptions>({
  addOptions() {
    return {
      ...this.parent?.(),
      allowedMimeTypes: SUPPORTED_MEDIA_MIME_TYPES,
      consumePasteEvent: true,
      onReject: defaultReject,
      onDrop: undefined,
      onPaste: undefined,
    };
  },

  addProseMirrorPlugins() {
    const {
      allowedMimeTypes,
      consumePasteEvent,
      onDrop,
      onPaste,
      onReject = defaultReject,
    } = this.options;

    return [
      new Plugin({ props: { transformPastedHTML: cleanClipboardHTML } }),
      FileHandlePlugin({
        key: new PluginKey(this.name),
        editor: this.editor,
        allowedMimeTypes,
        consumePasteEvent: consumePasteEvent ?? true,
        onDrop:
          onDrop ??
          ((editor, files, position) => {
            insertFilesIntoEditor(editor, files, { onReject, position });
          }),
        onPaste:
          onPaste ??
          ((editor, files, htmlContent) => {
            handleFilePaste(editor, files, htmlContent, onReject);
          }),
      }),
    ];
  },
});

export { createImageAltText };
export { extractImageUrlsFromHtml, htmlHasRichNonImageContent } from "./clipboard-html";
