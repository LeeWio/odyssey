"use client";

import { ListUl } from "@gravity-ui/icons";
import { useTranslations } from "next-intl";
import { Button, Dropdown, Header, Label } from "@heroui/react";
import { FloatingToc } from "@heroui-pro/react";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import type {
  TableOfContentData,
  TableOfContentDataItem,
} from "@tiptap/extension-table-of-contents";
import type React from "react";
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

export type TableOfContentsAnchor = TableOfContentDataItem;

const EMPTY_TABLE_OF_CONTENTS: TableOfContentData = [];

function subscribeToOutline(onChange: () => void) {
  window.addEventListener("odyssey-outline-scroll", onChange);
  return () => window.removeEventListener("odyssey-outline-scroll", onChange);
}

export type TableOfContentsProps = {
  className?: string;
  items?: TableOfContentData;
  maxHeadingLevel?: number;
  maxShowCount?: number;
  onItemClick?: () => void;
  placement?: "left" | "right";
  position?: "container" | "viewport";
  scrollMode?: "editor" | "window";
  topOffset?: number;
  triggerMode?: "hover" | "press";
  updateLocationHash?: boolean;
};

function getScrollRoot(editorElement: HTMLElement, scrollMode: "editor" | "window") {
  if (scrollMode === "window") return window;

  return editorElement.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
}

function getHeadingElement(editorElement: HTMLElement, id: string) {
  return editorElement.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(id)}"]`);
}

function isHeadingVisible(
  element: HTMLElement,
  scrollRoot: HTMLElement | Window,
  topOffset: number
) {
  const elementRect = element.getBoundingClientRect();
  const rootTop = scrollRoot instanceof Window ? 0 : scrollRoot.getBoundingClientRect().top;
  const rootBottom =
    scrollRoot instanceof Window ? window.innerHeight : scrollRoot.getBoundingClientRect().bottom;

  return elementRect.top >= rootTop + topOffset && elementRect.bottom <= rootBottom;
}

function scrollToHeading(
  element: HTMLElement,
  scrollRoot: HTMLElement | Window,
  topOffset: number
) {
  if (scrollRoot instanceof Window) {
    scrollRoot.scrollTo({
      behavior: "auto",
      top: element.getBoundingClientRect().top + scrollRoot.scrollY - topOffset,
    });
    return;
  }

  const rootTop = scrollRoot.getBoundingClientRect().top;

  scrollRoot.scrollTo({
    behavior: "auto",
    top: scrollRoot.scrollTop + element.getBoundingClientRect().top - rootTop - topOffset,
  });
}

/** Navigate the draft by its current selection, including chapters below the fold. */
export function EditorOutlineMenu() {
  const { editor, isDisabled } = useRichTextEditor();
  const t = useTranslations("EditorDraft");
  const headings = useRichTextEditorState(({ editor }) =>
    editor.storage.tableOfContents?.content.filter((item) => item.originalLevel <= 3)
  );
  const activeId = useRichTextEditorState(
    ({ editor }) =>
      editor.storage.tableOfContents?.content.findLast(
        (item) => item.originalLevel <= 3 && item.pos <= editor.state.selection.from
      )?.id
  );

  if (!editor || !headings?.length) return null;
  const scroller = editor.view.dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');

  const goToHeading = (item: TableOfContentsAnchor) => {
    const heading = getHeadingElement(editor.view.dom, item.id);
    if (!heading || !scroller) return;
    editor
      .chain()
      .setTextSelection(editor.view.posAtDOM(heading, 0))
      .focus(undefined, { scrollIntoView: false })
      .run();
    if (!isHeadingVisible(heading, scroller, 16)) scrollToHeading(heading, scroller, 16);
  };

  return (
    <Dropdown>
      <Button size="sm" variant="tertiary" isDisabled={isDisabled}>
        <ListUl aria-hidden="true" className="size-4" />
        {t("outline")}
      </Button>
      <Dropdown.Popover
        placement="top end"
        className="max-h-[min(24rem,60dvh)] w-64 max-w-[calc(100dvw-2rem)] overflow-y-auto overscroll-contain bg-[var(--glass-pinned-surface,var(--overlay))]!"
        UNSTABLE_portalContainer={
          editor.view.dom.closest<HTMLElement>('[data-slot="modal-dialog"]') ?? undefined
        }
      >
        <Dropdown.Menu
          aria-label={t("outline")}
          selectionMode="single"
          selectedKeys={activeId ? [activeId] : []}
        >
          {headings.map((item) => (
            <Dropdown.Item
              id={item.id}
              key={item.id}
              textValue={item.textContent}
              onAction={() => goToHeading(item)}
            >
              <Label
                className={cn(
                  "min-w-0 flex-1 wrap-anywhere whitespace-normal",
                  item.level === 2 && "ps-3",
                  item.level >= 3 && "ps-6"
                )}
              >
                {item.textContent}
              </Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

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
    topOffset = 0,
    triggerMode = "hover",
    updateLocationHash = true,
  }: TableOfContentsProps) => {
    const { editor } = useRichTextEditor();
    const storedItems =
      useRichTextEditorState(
        (state) =>
          (state.editor.storage.tableOfContents?.content as TableOfContentData | undefined) ??
          EMPTY_TABLE_OF_CONTENTS
      ) ?? EMPTY_TABLE_OF_CONTENTS;
    const cursorPosition =
      useRichTextEditorState((state) => state.editor.state.selection.from) ?? null;
    const allItems = controlledItems ?? storedItems;
    const items = useMemo(
      () => allItems.filter((item) => item.originalLevel <= maxHeadingLevel).slice(0, maxShowCount),
      [allItems, maxHeadingLevel, maxShowCount]
    );
    const activeSignature = useSyncExternalStore(
      subscribeToOutline,
      () => items.map((item) => (item.isActive ? item.id : "")).join("|"),
      () => ""
    );
    const [containerActiveId, setContainerActiveId] = useState("");
    const [manualActiveId, setManualActiveId] = useState<string | null>(null);
    const manualNavigationCleanupRef = useRef<() => void>(() => undefined);

    useEffect(() => {
      if (scrollMode !== "editor" || !editor || items.length === 0) return;

      const scrollRoot = getScrollRoot(editor.view.dom, scrollMode);
      if (!scrollRoot || scrollRoot instanceof Window) return;

      let frame = 0;
      const updateActiveHeading = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const rootTop = scrollRoot.getBoundingClientRect().top;
          let activeId = items[0]?.id ?? "";

          for (const item of items) {
            const heading = item.dom ?? getHeadingElement(editor.view.dom, item.id);
            if (!heading) continue;
            if (heading.getBoundingClientRect().top - rootTop <= topOffset) {
              activeId = item.id;
              continue;
            }
            break;
          }

          setContainerActiveId((current) => (current === activeId ? current : activeId));
        });
      };

      updateActiveHeading();
      scrollRoot.addEventListener("scroll", updateActiveHeading, { passive: true });
      return () => {
        cancelAnimationFrame(frame);
        scrollRoot.removeEventListener("scroll", updateActiveHeading);
      };
    }, [editor, items, scrollMode, topOffset]);

    if (!editor || items.length === 0) {
      return null;
    }

    const onItemClick = (event: React.MouseEvent, item: TableOfContentsAnchor) => {
      event.preventDefault();

      const element = item.dom ?? getHeadingElement(editor.view.dom, item.id);
      const scrollRoot = getScrollRoot(editor.view.dom, scrollMode);

      if (!element || !scrollRoot) return;

      editor
        .chain()
        .focus()
        .setTextSelection(item.pos + 1)
        .run();
      manualNavigationCleanupRef.current();
      setManualActiveId(item.id);

      if (!isHeadingVisible(element, scrollRoot, topOffset)) {
        scrollToHeading(element, scrollRoot, topOffset);

        let releaseTimer: number | null = null;

        const cleanupManualNavigation = () => {
          if (releaseTimer !== null) {
            window.clearTimeout(releaseTimer);
            releaseTimer = null;
          }

          scrollRoot.removeEventListener("scroll", scheduleManualNavigationRelease);
          manualNavigationCleanupRef.current = () => undefined;
        };

        const scheduleManualNavigationRelease = () => {
          if (releaseTimer !== null) {
            window.clearTimeout(releaseTimer);
          }

          releaseTimer = window.setTimeout(() => {
            setManualActiveId(null);
            cleanupManualNavigation();
          }, 160);
        };

        manualNavigationCleanupRef.current = cleanupManualNavigation;
        scrollRoot.addEventListener("scroll", scheduleManualNavigationRelease, { passive: true });
        scheduleManualNavigationRelease();
      } else {
        const releaseTimer = window.setTimeout(() => {
          setManualActiveId(null);
          manualNavigationCleanupRef.current = () => undefined;
        }, 600);

        manualNavigationCleanupRef.current = () => {
          window.clearTimeout(releaseTimer);
          manualNavigationCleanupRef.current = () => undefined;
        };
      }

      if (updateLocationHash && window.history.pushState) {
        window.history.pushState(null, "", `#${item.id}`);
      }

      propOnItemClick?.();
    };

    const pluginActiveItem = items.find((item) => item.isActive);
    const cursorActiveItem =
      scrollMode === "editor" && cursorPosition !== null
        ? items.reduce<TableOfContentsAnchor | undefined>(
            (activeItem, item) => (item.pos <= cursorPosition ? item : activeItem),
            undefined
          )
        : undefined;
    const activeId =
      manualActiveId ??
      (scrollMode === "editor" ? containerActiveId : pluginActiveItem?.id) ??
      cursorActiveItem?.id ??
      items[0]?.id ??
      "";
    void activeSignature;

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
                // FloatingToc.Item documents onClick (not onPress) — keep the documented API.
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
export default RichTextTableOfContents;
