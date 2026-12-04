"use client";

import { useTranslations } from "next-intl";

import { Button, Dropdown, Label } from "@heroui/react";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import { Check, Equal, LayoutColumns, LayoutColumns3, Xmark } from "@gravity-ui/icons";
import { areEqualColumnWidths } from "../extensions/multi-column/column-widths";
import {
  getColumnCountAtSelection,
  getColumnWidthsAtSelection,
} from "../extensions/multi-column/columns";

interface MultiColumnCommandState {
  canRemove: boolean;
  canResetWidths: boolean;
  canUseTwoColumns: boolean;
  canUseThreeColumns: boolean;
  columnCount: 2 | 3 | null;
}

const EMPTY_COMMAND_STATE: MultiColumnCommandState = {
  canRemove: false,
  canResetWidths: false,
  canUseTwoColumns: false,
  canUseThreeColumns: false,
  columnCount: null,
};

export function MultiColumnMenu() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const commandState =
    useRichTextEditorState(
      ({ editor: currentEditor }) => {
        const columnCount = getColumnCountAtSelection(currentEditor.state);
        const columnWidths = getColumnWidthsAtSelection(currentEditor.state);

        return {
          canRemove: currentEditor.can().unsetColumns(),
          canResetWidths:
            Boolean(columnWidths && !areEqualColumnWidths(columnWidths)) &&
            currentEditor.can().resetColumnWidths(),
          canUseTwoColumns: columnCount
            ? currentEditor.can().setColumnCount(2)
            : currentEditor.can().insertColumns(2),
          canUseThreeColumns: columnCount
            ? currentEditor.can().setColumnCount(3)
            : currentEditor.can().insertColumns(3),
          columnCount,
        };
      },
      (previous, next) =>
        previous?.canRemove === next?.canRemove &&
        previous?.canResetWidths === next?.canResetWidths &&
        previous?.canUseTwoColumns === next?.canUseTwoColumns &&
        previous?.canUseThreeColumns === next?.canUseThreeColumns &&
        previous?.columnCount === next?.columnCount
    ) ?? EMPTY_COMMAND_STATE;

  const unavailableKeys = [
    ...(!commandState.canUseTwoColumns ? ["cols-2"] : []),
    ...(!commandState.canUseThreeColumns ? ["cols-3"] : []),
    ...(!commandState.canResetWidths ? ["equal-widths"] : []),
    ...(!commandState.canRemove ? ["remove-columns"] : []),
  ];

  const applyColumnCount = (count: 2 | 3) => {
    if (!editor || isDisabled || isReadOnly) {
      return;
    }

    if (commandState.columnCount) {
      editor.chain().focus().setColumnCount(count).run();
      return;
    }

    editor.chain().focus().insertColumns(count).run();
  };

  const removeColumns = () => {
    if (!editor || isDisabled || isReadOnly) {
      return;
    }

    editor.chain().focus().unsetColumns().run();
  };

  const resetColumnWidths = () => {
    if (!editor || isDisabled || isReadOnly) return;

    editor.chain().focus().resetColumnWidths().run();
  };

  return (
    <Dropdown>
      <Button
        aria-label={t("toolbar.columns")}
        isDisabled={!editor || isDisabled || isReadOnly}
        size="sm"
        variant={commandState.columnCount ? "secondary" : "ghost"}
      >
        <LayoutColumns aria-hidden="true" className="size-4" />
        {t("toolbar.columns")}
      </Button>

      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={t("toolbar.columns")}
          disabledKeys={unavailableKeys}
          onAction={(key) => {
            if (key === "cols-2") applyColumnCount(2);
            if (key === "cols-3") applyColumnCount(3);
            if (key === "equal-widths") resetColumnWidths();
            if (key === "remove-columns") removeColumns();
          }}
        >
          <Dropdown.Item id="cols-2" textValue={t("toolbar.columns2")}>
            <LayoutColumns aria-hidden="true" className="text-muted size-4" data-slot="icon" />
            <Label>{t("toolbar.columns2")}</Label>
            {commandState.columnCount === 2 && (
              <>
                <Check aria-hidden="true" className="ms-auto size-4" />
                <Label className="sr-only">{t("toolbar.current")}</Label>
              </>
            )}
          </Dropdown.Item>
          <Dropdown.Item id="cols-3" textValue={t("toolbar.columns3")}>
            <LayoutColumns3 aria-hidden="true" className="text-muted size-4" data-slot="icon" />
            <Label>{t("toolbar.columns3")}</Label>
            {commandState.columnCount === 3 && (
              <>
                <Check aria-hidden="true" className="ms-auto size-4" />
                <Label className="sr-only">{t("toolbar.current")}</Label>
              </>
            )}
          </Dropdown.Item>
          <Dropdown.Item id="equal-widths" textValue={t("toolbar.equal")}>
            <Equal aria-hidden="true" className="text-muted size-4" data-slot="icon" />
            <Label>{t("toolbar.equal")}</Label>
          </Dropdown.Item>
          <Dropdown.Item id="remove-columns" textValue={t("toolbar.removeColumns")}>
            <Xmark aria-hidden="true" className="text-muted size-4" data-slot="icon" />
            <Label>{t("toolbar.removeColumns")}</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
