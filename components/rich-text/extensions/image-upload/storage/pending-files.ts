import type { Editor } from "@tiptap/core";

const pendingFiles = new WeakMap<Editor, Map<string, File>>();
let nextFileKey = 0;

export function stashPendingImageFile(editor: Editor, file: File): string {
  const key = `image-file-${Date.now()}-${++nextFileKey}`;
  let files = pendingFiles.get(editor);
  if (!files) {
    files = new Map();
    pendingFiles.set(editor, files);
  }
  files.set(key, file);
  return key;
}

export function getPendingImageFile(editor: Editor, key: string): File | null {
  return pendingFiles.get(editor)?.get(key) ?? null;
}

export function discardPendingImageFile(editor: Editor, key: string) {
  pendingFiles.get(editor)?.delete(key);
}

export function clearPendingImageFiles(editor: Editor) {
  pendingFiles.delete(editor);
}
