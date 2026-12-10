"use client";

import { useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import { useEffect } from "react";
import { useOutlineItems } from "@/components/rich-text/extensions/table-of-contents/hooks/use-outline-items";
import { useArticleOutlinePublisher, useArticleReadingMinutesPublisher } from "./article-outline";

const CHARACTERS_PER_MINUTE = 260;

/** Publishes HeroUI's character count as reading minutes for the article hero. */
export function ArticleReadingTimeSource() {
  const publish = useArticleReadingMinutesPublisher();
  const characterCount = useRichTextEditorState((state) => {
    const count = state.editor.storage.characterCount?.characters?.();
    return count && count > 0 ? count : null;
  });

  useEffect(() => {
    publish(characterCount ? Math.max(1, Math.ceil(characterCount / CHARACTERS_PER_MINUTE)) : null);
    return () => publish(null);
  }, [characterCount, publish]);

  return null;
}

/** Publishes the editor's heading list to the reading action bar. */
export function ArticleOutlineSource({
  label,
  maxHeadingLevel = 3,
}: {
  label: string;
  maxHeadingLevel?: number;
}) {
  const publish = useArticleOutlinePublisher();
  const items = useOutlineItems(maxHeadingLevel);

  useEffect(() => {
    publish(items.length ? { items, label } : null);
  }, [items, label, publish]);

  useEffect(() => () => publish(null), [publish]);

  return null;
}
