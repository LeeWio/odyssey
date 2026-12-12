"use client";
import layoutSplitColumnsIcon from "@iconify-icons/gravity-ui/layout-split-columns";
import layoutSplitColumns3Icon from "@iconify-icons/gravity-ui/layout-split-columns-3";
import textOutdentIcon from "@iconify-icons/gravity-ui/text-outdent";
import { useTranslations } from "next-intl";

import { Segment } from "@heroui-pro/react";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import { Icon } from "@iconify/react";
import type { Editor } from "@tiptap/react";
import { useCallback } from "react";

import {
  getActiveColumnLayoutPreset,
  getColumnLayoutPresetWidths,
  type ColumnLayoutPreset,
} from "../utils/column-widths";
import { getColumnCountAtSelection, getColumnWidthsAtSelection } from "../columns";
import type { ShouldShowProps } from "../../../menus/types";
import { BubbleMenu } from "../../../menus/bubble-menu";

const COLUMN_LAYOUT_OPTIONS: ReadonlyArray<{
  preset: ColumnLayoutPreset;
}> = [{ preset: "equal" }, { preset: "left" }, { preset: "center" }, { preset: "right" }];

function getColumnsElement(editor: Editor) {
  const { from } = editor.state.selection;
  const domAtPosition = editor.view.domAtPos(from).node;
  const element =
    domAtPosition instanceof HTMLElement ? domAtPosition : domAtPosition.parentElement;

  return element?.closest<HTMLElement>('[data-type="columns"]') ?? null;
}

export function ColumnsMenu() {
  const t = useTranslations("EditorDraft.columnMenu");
  const { editor, isReadOnly } = useRichTextEditor();
  const columnState = useRichTextEditorState(({ editor: currentEditor }) => {
    const count = getColumnCountAtSelection(currentEditor.state);
    const widths = getColumnWidthsAtSelection(currentEditor.state);

    return {
      activePreset: widths ? getActiveColumnLayoutPreset(widths) : null,
      count,
    };
  });

  const shouldShow = useCallback(
    ({ editor: currentEditor, element, state, view }: ShouldShowProps) => {
      if (
        isReadOnly ||
        !currentEditor.isEditable ||
        currentEditor.view.dragging ||
        view.isDestroyed
      ) {
        return false;
      }

      const menuHasFocus = element.contains(document.activeElement);

      return (
        state.selection.empty &&
        (view.hasFocus() || menuHasFocus) &&
        !["table", "callout", "codeBlock", "highlightedCodeBlock", "detailsSummary", "link"].some(
          (type) => currentEditor.isActive(type)
        ) &&
        getColumnCountAtSelection(state) !== null
      );
    },
    [isReadOnly]
  );

  const setColumnCount = useCallback(
    (count: 2 | 3) => {
      editor?.commands.setColumnCount(count);
    },
    [editor]
  );
  const columnCount = columnState?.count ?? null;

  const setLayoutPreset = useCallback(
    (preset: ColumnLayoutPreset) => {
      if (!editor || !columnCount) return;

      const widths = getColumnLayoutPresetWidths(columnCount, preset);

      if (widths) {
        editor.commands.setColumnWidths(widths);
      }
    },
    [columnCount, editor]
  );

  if (!editor) return null;

  const availableLayoutOptions = COLUMN_LAYOUT_OPTIONS.filter(
    ({ preset }) => columnCount === 3 || preset !== "center"
  );

  return (
    <BubbleMenu
      aria-label={t("actions")}
      pluginKey="columns-menu"
      shouldShow={shouldShow}
      getReferencedVirtualElement={() => getColumnsElement(editor)}
    >
      <RichTextEditor.ToolbarGroup aria-label={t("actions")}>
        <Segment
          aria-label={t("count")}
          selectedKey={columnCount ? String(columnCount) : null}
          size="sm"
          onSelectionChange={(key) => {
            const count = Number(key);

            if (count === 2 || count === 3) setColumnCount(count);
          }}
        >
          <Segment.Item aria-label={t("two")} id="2">
            <Icon aria-hidden="true" icon={layoutSplitColumnsIcon} />
          </Segment.Item>
          <Segment.Item aria-label={t("three")} id="3">
            <Icon aria-hidden="true" icon={layoutSplitColumns3Icon} />
          </Segment.Item>
        </Segment>

        <Segment
          aria-label={t("width")}
          selectedKey={columnState?.activePreset}
          size="sm"
          onSelectionChange={(key) => setLayoutPreset(String(key) as ColumnLayoutPreset)}
        >
          {availableLayoutOptions.map(({ preset }) => (
            <Segment.Item key={preset} id={preset}>
              {t(preset)}
            </Segment.Item>
          ))}
        </Segment>

        <RichTextEditor.CommandButton
          aria-label={t("unwrap")}
          tooltip={t("unwrap")}
          variant="ghost"
          onCommand={(editor) => editor.chain().focus().unsetColumns().run()}
        >
          <Icon aria-hidden="true" icon={textOutdentIcon} />
        </RichTextEditor.CommandButton>
      </RichTextEditor.ToolbarGroup>
    </BubbleMenu>
  );
}
