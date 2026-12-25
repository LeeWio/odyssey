import { toast } from "@heroui/react";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type ChangeEvent } from "react";
import { useUploadFileMutation } from "@/lib/features/file";
import { beginImageReplacement, finishImageReplacement } from "../plugins/image-replacement";
import { validateMediaFile } from "../../media/storage/media-upload";

export function useImageReplacement(editor: Editor | null) {
  const t = useTranslations("EditorDraft.imageMenu");
  const [upload] = useUploadFileMutation();
  const inputRef = useRef<HTMLInputElement>(null);
  const picker = useRef<symbol | null>(null);
  const uploads = useRef(new Map<symbol, () => void>());

  useEffect(() => {
    const requests = uploads.current;
    const input = inputRef.current;
    const cancelPicker = () => {
      if (editor && picker.current) finishImageReplacement(editor, picker.current);
      picker.current = null;
    };
    input?.addEventListener("cancel", cancelPicker);
    return () => {
      input?.removeEventListener("cancel", cancelPicker);
      cancelPicker();
      if (!editor) return;
      for (const [target, abort] of requests) {
        abort();
        finishImageReplacement(editor, target);
      }
      requests.clear();
    };
  }, [editor]);

  function openPicker() {
    if (!editor || !inputRef.current) return;
    if (picker.current) finishImageReplacement(editor, picker.current);
    picker.current = beginImageReplacement(editor);
    if (picker.current) inputRef.current.click();
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.item(0);
    event.target.value = "";
    const target = picker.current;
    picker.current = null;
    if (!editor || !target) return;
    await replaceFile(target, file ?? undefined);
  }

  async function replaceFile(target: symbol, file?: File) {
    if (!editor || editor.isDestroyed) return;
    const error = file && validateMediaFile(file, "image");
    if (!file || error) {
      if (error) toast.warning(error);
      finishImageReplacement(editor, target);
      return;
    }

    const request = upload(file);
    uploads.current.set(target, request.abort);
    let src: string | undefined;
    try {
      src = (await request.unwrap()).fileUrl;
    } catch {
      if (uploads.current.has(target)) toast.danger(t("failed"));
    } finally {
      if (uploads.current.delete(target)) finishImageReplacement(editor, target, src);
    }
  }

  return { inputRef, openPicker, selectFile, replaceFile };
}
