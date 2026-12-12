"use client";

import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { TextOutdent } from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";

function shouldShow({ editor, state, view, element }: ShouldShowProps) {
  return (
    editor.isEditable &&
    !view.dragging &&
    state.selection.empty &&
    state.selection.$from.parent.type.name === "detailsSummary" &&
    (view.hasFocus() || element.contains(document.activeElement))
  );
}

export function DetailsMenu() {
  const t = useTranslations("EditorDraft");
  return (
    <BubbleMenu
      pluginKey="details-menu"
      toolbarProps={{ "aria-label": t("slash.commands.details") }}
      shouldShow={shouldShow}
      options={{ placement: "top-start", shift: { padding: 8 } }}
    >
      <RichTextEditor.CommandButton
        isIconOnly={false}
        aria-label={t("unwrapDetails")}
        onCommand={(editor) => editor.chain().focus().unsetDetails().run()}
      >
        <TextOutdent aria-hidden="true" />
        {t("unwrapDetails")}
      </RichTextEditor.CommandButton>
    </BubbleMenu>
  );
}
