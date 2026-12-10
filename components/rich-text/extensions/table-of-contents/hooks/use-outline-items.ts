"use client";

import { useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import type { TableOfContentData } from "@tiptap/extension-table-of-contents";
import { useMemo } from "react";

const EMPTY_OUTLINE: TableOfContentData = [];

export function useOutlineItems(
  maxHeadingLevel: number,
  maxShowCount?: number,
  controlledItems?: TableOfContentData
) {
  const storedItems = useRichTextEditorState(
    ({ editor }) => editor.storage.tableOfContents?.content ?? EMPTY_OUTLINE,
    Object.is
  );
  const items = controlledItems ?? storedItems ?? EMPTY_OUTLINE;

  return useMemo(
    () =>
      items
        .filter((item) => item.originalLevel <= maxHeadingLevel)
        .slice(0, maxShowCount ?? items.length),
    [items, maxHeadingLevel, maxShowCount]
  );
}
