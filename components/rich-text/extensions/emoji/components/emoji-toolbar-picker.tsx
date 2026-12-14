"use client";

import { EmojiPicker } from "@heroui-pro/react";
import { Button, Tooltip } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { FaceSmile } from "@/components/icons/gravity";
import { emojiToShortcode } from "@tiptap/extension-emoji";
import type { Editor } from "@tiptap/react";
import { useState } from "react";

import { EmojiPickerContent } from "./emoji-picker";

function insertEmoji(editor: Editor, unicode: string) {
  const shortcode = emojiToShortcode(unicode, editor.storage.emoji.emojis);

  if (shortcode) {
    return editor.chain().focus().setEmoji(shortcode).run();
  }

  return editor.chain().focus().insertContent(unicode).run();
}

export function EmojiToolbarPicker({
  label,
  isIconOnly = false,
}: {
  label: string;
  isIconOnly?: boolean;
}) {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [skinTone, setSkinTone] = useState("default");

  const handleSelect = (unicode: string) => {
    window.requestAnimationFrame(() => {
      if (editor?.isEditable && !editor.isDestroyed) insertEmoji(editor, unicode);
    });
  };

  const trigger = (
    <Button aria-label={label} isIconOnly={isIconOnly} size="sm" variant="ghost">
      <FaceSmile aria-hidden="true" />
      {!isIconOnly && label}
    </Button>
  );

  return (
    <EmojiPicker
      aria-label={label}
      selectedKey={null}
      isDisabled={!editor || isDisabled || isReadOnly}
      onSelectionChange={(key) => {
        if (key !== null) handleSelect(String(key));
      }}
    >
      {isIconOnly ? (
        <Tooltip>
          {trigger}
          <Tooltip.Content>{label}</Tooltip.Content>
        </Tooltip>
      ) : (
        trigger
      )}

      <EmojiPicker.Popover placement="bottom start">
        <EmojiPicker.Content>
          <EmojiPickerContent skinTone={skinTone} onSkinToneChange={setSkinTone} />
        </EmojiPicker.Content>
      </EmojiPicker.Popover>
    </EmojiPicker>
  );
}
