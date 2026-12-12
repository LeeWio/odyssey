"use client";

import { ListUl } from "@/components/icons/gravity";
import { Button, Dropdown, Label } from "@heroui/react";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import type { TableOfContentDataItem } from "@tiptap/extension-table-of-contents";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { useOutlineItems } from "../hooks/use-outline-items";
import {
  getHeadingElement,
  getScrollRoot,
  isHeadingVisible,
  scrollToHeading,
} from "../utils/heading-navigation";

/** Navigate the draft by its current selection, including chapters below the fold. */
export function EditorOutlineMenu() {
  const { editor, isDisabled } = useRichTextEditor();
  const t = useTranslations("EditorDraft");
  const headings = useOutlineItems(3);
  const activeId = useRichTextEditorState(
    ({ editor }) => headings.findLast((item) => item.pos <= editor.state.selection.from)?.id
  );

  if (!editor || !headings.length) return null;
  const scroller = getScrollRoot(editor.view.dom, "editor");

  const goToHeading = (item: TableOfContentDataItem) => {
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
