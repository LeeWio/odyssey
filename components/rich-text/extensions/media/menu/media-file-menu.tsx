"use client";

import { ArrowRotateRight } from "@/components/icons/gravity";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { isNodeSelection } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { getMediaUpload } from "../storage/media-upload";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";

function shouldShow({ editor, state, view, element }: ShouldShowProps) {
  const { selection } = state;
  return (
    editor.isEditable &&
    !view.dragging &&
    isNodeSelection(selection) &&
    (selection.node.type.name === "audio" || selection.node.type.name === "attachment") &&
    Boolean(selection.node.attrs.src) &&
    !getMediaUpload(editor, selection.node.attrs.uploadId) &&
    (view.hasFocus() || element.contains(document.activeElement))
  );
}

export function MediaFileMenu() {
  const t = useTranslations("EditorDraft.media");
  return (
    <BubbleMenu
      pluginKey="media-file-menu"
      shouldShow={shouldShow}
      toolbarProps={{ "aria-label": t("actions") }}
      options={{ placement: "top-start", shift: { padding: 8 } }}
    >
      <RichTextEditor.CommandButton
        isIconOnly={false}
        aria-label={t("replace")}
        onCommand={(editor) => {
          const dom = editor.view.nodeDOM(editor.state.selection.from);
          if (dom instanceof HTMLElement)
            dom.querySelector<HTMLInputElement>("input[data-replace-media]")?.click();
        }}
      >
        <ArrowRotateRight aria-hidden="true" />
        {t("replace")}
      </RichTextEditor.CommandButton>
    </BubbleMenu>
  );
}
