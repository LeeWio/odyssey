"use client";

import { useTranslations } from "next-intl";
import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { ArrowUturnCcwLeft, ArrowUturnCwRight, Bold, Italic } from "@gravity-ui/icons";
import { LinkPopover } from "./link-popover";
import { BlockTypeSelector } from "./block-type-selector";
import { FindReplacePopover } from "./find-replace-popover";
import { ContentInteroperabilityDialog } from "./content-interoperability-dialog";
import { InsertToolsPopover } from "./insert-tools-popover";
import { ToolbarFormattingMenu } from "./toolbar-formatting-menu";

export function FixedToolbar() {
  const t = useTranslations("EditorDraft.toolbar");
  const { editor, isReadOnly } = useRichTextEditor();
  if (!editor || isReadOnly) return null;

  return (
    <div className="@container shrink-0">
      <RichTextEditor.Toolbar
        aria-label={t("label")}
        className="grid! grid-cols-[1fr_auto] gap-x-2! gap-y-0.5! @min-[36rem]:flex! @min-[36rem]:flex-nowrap"
      >
        <RichTextEditor.ToolbarGroup aria-label={t("blocks")}>
          <BlockTypeSelector />
          <InsertToolsPopover />
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarSeparator
          orientation="vertical"
          className="hidden @min-[36rem]:block"
        />
        <RichTextEditor.ToolbarGroup aria-label={t("format")} className="col-start-1 row-start-2">
          <RichTextEditor.ToggleButton command="bold" aria-label={t("bold")} tooltip={t("bold")}>
            <Bold aria-hidden="true" />
          </RichTextEditor.ToggleButton>
          <RichTextEditor.ToggleButton
            command="italic"
            aria-label={t("italic")}
            tooltip={t("italic")}
          >
            <Italic aria-hidden="true" />
          </RichTextEditor.ToggleButton>
          <LinkPopover />
          <ToolbarFormattingMenu />
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarGroup
          aria-label={t("history")}
          className="col-start-2 row-start-1 justify-end @min-[36rem]:ms-auto"
        >
          <RichTextEditor.ActionButton
            aria-label={t("undoAction")}
            tooltip={t("undo")}
            action="undo"
          >
            <ArrowUturnCcwLeft aria-hidden="true" />
          </RichTextEditor.ActionButton>
          <RichTextEditor.ActionButton
            aria-label={t("redoAction")}
            tooltip={t("redo")}
            action="redo"
          >
            <ArrowUturnCwRight aria-hidden="true" />
          </RichTextEditor.ActionButton>
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarSeparator
          orientation="vertical"
          className="hidden @min-[36rem]:block"
        />
        <RichTextEditor.ToolbarGroup
          aria-label={t("document")}
          className="col-start-2 row-start-2 justify-end"
        >
          <FindReplacePopover />
          <ContentInteroperabilityDialog />
        </RichTextEditor.ToolbarGroup>
      </RichTextEditor.Toolbar>
    </div>
  );
}
