"use client";

import { Header } from "@heroui/react";
import { FloatingToc } from "@heroui-pro/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type {
  TableOfContentData,
  TableOfContentDataItem,
} from "@tiptap/extension-table-of-contents";
import { memo, useEffect, useRef, useState, type MouseEvent } from "react";

import { ARTICLE_OUTLINE_TOP_OFFSET } from "@/lib/reading-scroll";
import { cn } from "@/lib/utils";
import { useOutlineItems } from "../hooks/use-outline-items";
import { useScrollActiveHeading } from "../hooks/use-scroll-active-heading";
import {
  getHeadingElement,
  getScrollRoot,
  isHeadingVisible,
  scrollToHeading,
  type OutlineScrollMode,
} from "../utils/heading-navigation";

export type TableOfContentsProps = {
  className?: string;
  items?: TableOfContentData;
  maxHeadingLevel?: number;
  maxShowCount?: number;
  onItemClick?: () => void;
  placement?: "left" | "right";
  position?: "container" | "viewport";
  scrollMode?: OutlineScrollMode;
  topOffset?: number;
  triggerMode?: "hover" | "press";
  updateLocationHash?: boolean;
};

export const RichTextTableOfContents = memo(
  ({
    className,
    items: controlledItems,
    maxHeadingLevel = 3,
    maxShowCount = 20,
    onItemClick: propOnItemClick,
    placement = "right",
    position = "viewport",
    scrollMode = "window",
    topOffset = scrollMode === "window" ? ARTICLE_OUTLINE_TOP_OFFSET : 0,
    triggerMode = "hover",
    updateLocationHash = true,
  }: TableOfContentsProps) => {
    const { editor } = useRichTextEditor();
    const items = useOutlineItems(maxHeadingLevel, maxShowCount, controlledItems);
    const scrollActiveId = useScrollActiveHeading(editor, items, scrollMode, topOffset);
    const [navigation, setNavigation] = useState<{ editor: typeof editor; id: string } | null>(
      null
    );
    const releaseTimer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(releaseTimer.current), [editor]);

    if (!editor || items.length === 0) return null;

    const activeId =
      (navigation?.editor === editor && items.some((item) => item.id === navigation.id)
        ? navigation.id
        : scrollActiveId) || items[0]?.id;

    const onItemClick = (event: MouseEvent, item: TableOfContentDataItem) => {
      event.preventDefault();
      const element = item.dom ?? getHeadingElement(editor.view.dom, item.id);
      const scrollRoot = getScrollRoot(editor.view.dom, scrollMode);
      if (!element || !scrollRoot) return;

      editor
        .chain()
        .setTextSelection(item.pos + 1)
        .focus(undefined, { scrollIntoView: false })
        .run();
      if (!isHeadingVisible(element, scrollRoot, topOffset)) {
        scrollToHeading(element, scrollRoot, topOffset);
      }

      setNavigation({ editor, id: item.id });
      window.clearTimeout(releaseTimer.current);
      releaseTimer.current = window.setTimeout(() => setNavigation(null), 600);

      if (updateLocationHash) window.history.pushState(null, "", `#${encodeURIComponent(item.id)}`);
      propOnItemClick?.();
    };

    return (
      <div
        className={cn(
          "top-1/2 z-40 hidden -translate-y-1/2 md:block",
          position === "container" ? "absolute" : "fixed",
          placement === "left" ? "left-4 lg:left-6" : "right-4 lg:right-6",
          className
        )}
      >
        <FloatingToc placement={placement} triggerMode={triggerMode}>
          <FloatingToc.Trigger aria-label="Table of contents">
            {items.map((item) => (
              <FloatingToc.Bar key={item.id} active={item.id === activeId} level={item.level} />
            ))}
          </FloatingToc.Trigger>

          <FloatingToc.Content className="max-h-80 w-72 overflow-y-auto">
            <Header className="text-muted mb-1 px-3 py-1 text-[10px] font-semibold tracking-wider uppercase select-none">
              Contents
            </Header>
            {items.map((item) => (
              <FloatingToc.Item
                key={item.id}
                active={item.id === activeId}
                level={item.level}
                onClick={(event) => onItemClick(event, item)}
              >
                {item.textContent}
              </FloatingToc.Item>
            ))}
          </FloatingToc.Content>
        </FloatingToc>
      </div>
    );
  }
);

RichTextTableOfContents.displayName = "RichTextTableOfContents";
