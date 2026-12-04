"use client";

import { useTranslations } from "next-intl";

import { Button, Popover } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { FaceSmile } from "@gravity-ui/icons";
import { emojiToShortcode } from "@tiptap/extension-emoji";
import type { Editor } from "@tiptap/react";
import { useState } from "react";

import { InlineEmojiPicker } from "../extensions/emoji/emoji-picker";

function insertEmoji(editor: Editor, unicode: string) {
  const shortcode = emojiToShortcode(unicode, editor.storage.emoji.emojis);

  if (shortcode) {
    return editor.chain().focus().setEmoji(shortcode).run();
  }

  return editor.chain().focus().insertContent(unicode).run();
}

export function EmojiToolbarPicker() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (unicode: string) => {
    setIsOpen(false);

    window.requestAnimationFrame(() => {
      if (editor) insertEmoji(editor, unicode);
    });
  };

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={t("toolbar.emoji")}
        isDisabled={!editor || isDisabled || isReadOnly}
        size="sm"
        variant="ghost"
      >
        <FaceSmile aria-hidden="true" />
        {t("toolbar.emoji")}
      </Button>

      <Popover.Content
        isNonModal
        className="overflow-visible bg-transparent p-0 shadow-none"
        placement="bottom start"
      >
        <Popover.Dialog className="p-0">
          <InlineEmojiPicker onSelect={handleSelect} />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
