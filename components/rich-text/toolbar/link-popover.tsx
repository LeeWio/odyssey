"use client";

import { useTranslations } from "next-intl";

import { useOverlayState } from "@heroui/react";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { Link } from "@gravity-ui/icons";
import { LinkMenuEdit } from "../menus/link-menu/link-menu-edit";

export function LinkPopover() {
  const t = useTranslations("EditorDraft.toolbar");
  const state = useOverlayState();

  return (
    <RichTextEditor.LinkPopover isOpen={state.isOpen} onOpenChange={state.setOpen}>
      <RichTextEditor.LinkPopover.Trigger isIconOnly aria-label={t("link")} tooltip={t("link")}>
        <Link aria-hidden="true" />
      </RichTextEditor.LinkPopover.Trigger>
      <RichTextEditor.LinkPopover.Content>
        <LinkMenuEdit onCancel={state.close} />
      </RichTextEditor.LinkPopover.Content>
    </RichTextEditor.LinkPopover>
  );
}
