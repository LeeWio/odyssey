"use client";

import type { Editor } from "@tiptap/core";
import type { TableOfContentData } from "@tiptap/extension-table-of-contents";
import { useEffect, useState } from "react";
import {
  getHeadingElement,
  getScrollRoot,
  type OutlineScrollMode,
} from "../utils/heading-navigation";

export function useScrollActiveHeading(
  editor: Editor | null,
  items: TableOfContentData,
  scrollMode: OutlineScrollMode,
  topOffset: number
) {
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    if (!editor || items.length === 0) return;
    const editorElement = editor.view.dom;
    const scrollRoot = getScrollRoot(editorElement, scrollMode);
    if (!scrollRoot) return;

    let frame = 0;
    const scheduleUpdate = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rootTop = scrollRoot instanceof Window ? 0 : scrollRoot.getBoundingClientRect().top;
        let current = items[0]?.id ?? "";
        for (const item of items) {
          const heading = item.dom ?? getHeadingElement(editorElement, item.id);
          if (heading && heading.getBoundingClientRect().top <= rootTop + topOffset)
            current = item.id;
        }
        setActiveId(current);
      });
    };

    scheduleUpdate();
    scrollRoot.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      cancelAnimationFrame(frame);
      scrollRoot.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [editor, items, scrollMode, topOffset]);

  return activeId;
}
