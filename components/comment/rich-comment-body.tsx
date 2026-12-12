"use client";

import type { JSONContent } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import { EmojiBase } from "@/components/rich-text/extensions/emoji/schema/emoji-base";

const extensions = [StarterKit.configure({ link: { openOnClick: false } }), EmojiBase];

export function RichCommentBody({ document }: { document: JSONContent }) {
  return renderToReactElement({ content: document, extensions });
}
