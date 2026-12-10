"use client";

import { Button, Modal } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { YoutubeLinkField } from "./youtube-link-field";
import { canEmbedYoutubeUrl } from "../utils/youtube-url";

export const OPEN_YOUTUBE_DIALOG_EVENT = "odyssey:open-youtube-dialog";

export function MediaInsertDialog() {
  const t = useTranslations("EditorDraft.video");
  const { editor } = useRichTextEditor();
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!editor) return;
    const editorElement = editor.view.dom;
    const openDialog = () => setIsOpen(true);
    editorElement.addEventListener(OPEN_YOUTUBE_DIALOG_EVENT, openDialog);
    return () => editorElement.removeEventListener(OPEN_YOUTUBE_DIALOG_EVENT, openDialog);
  }, [editor]);

  const insertVideo = () => {
    const normalizedUrl = url.trim();
    if (!editor || !canEmbedYoutubeUrl(normalizedUrl)) return;
    if (!editor.chain().focus().setYoutubeVideo({ src: normalizedUrl }).run()) return;
    setUrl("");
    setIsOpen(false);
  };

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={(nextIsOpen) => {
          setIsOpen(nextIsOpen);
          if (!nextIsOpen) setUrl("");
        }}
      >
        <Modal.Container size="sm">
          <Modal.Dialog aria-label={t("insert")}>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{t("insert")}</Modal.Heading>
            </Modal.Header>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                insertVideo();
              }}
            >
              <Modal.Body>
                <YoutubeLinkField autoFocus value={url} onChange={setUrl} />
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="tertiary">
                  {t("cancel")}
                </Button>
                <Button isDisabled={!canEmbedYoutubeUrl(url)} type="submit">
                  {t("insertAction")}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
