"use client";

import { Button } from "@heroui/react";
import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type { FloatingMenuProps } from "@tiptap/react/menus";

function isEmptyParagraph({ state }: Parameters<NonNullable<FloatingMenuProps["shouldShow"]>>[0]) {
  const { $from } = state.selection;
  return $from.parent.type.name === "paragraph" && $from.parent.content.size === 0;
}

export function EmptyLineMenu() {
  const { editor } = useRichTextEditor();
  if (!editor) return null;

  return (
    <RichTextEditor.FloatingMenu
      aria-label="Empty line insert menu"
      className="max-w-[calc(100dvw-1rem)]"
      shouldShow={isEmptyParagraph}
    >
      <Button size="sm" variant="ghost" onPress={() => editor.chain().focus().setParagraph().run()}>
        Paragraph
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onPress={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        Heading
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onPress={() => editor.chain().focus().toggleBulletList().run()}
      >
        List
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onPress={() => editor.chain().focus().setHorizontalRule().run()}
      >
        Divider
      </Button>
    </RichTextEditor.FloatingMenu>
  );
}
