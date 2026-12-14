"use client";

import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import { emptyLineCommands, insertAtCursor } from "./slash-commands";

export function EmptyLineMenu() {
  const t = useTranslations("EditorDraft.slash");

  return (
    <RichTextEditor.FloatingMenu
      aria-label={t("label")}
      shouldShow={({ editor, view, state }) => {
        const { empty, $anchor } = state.selection;
        return (
          editor.isEditable &&
          view.hasFocus() &&
          empty &&
          state.doc.childCount > 1 &&
          $anchor.depth === 1 &&
          $anchor.parent.type.name === "paragraph" &&
          $anchor.parent.content.size === 0
        );
      }}
    >
      {emptyLineCommands.map((command) => {
        const title = t(`commands.${command.id}`);
        return (
          <RichTextEditor.CommandButton
            key={command.id}
            aria-label={title}
            tooltip={title}
            onCommand={(editor) => insertAtCursor(editor, { ...command, title })}
          >
            {command.icon}
          </RichTextEditor.CommandButton>
        );
      })}
    </RichTextEditor.FloatingMenu>
  );
}
