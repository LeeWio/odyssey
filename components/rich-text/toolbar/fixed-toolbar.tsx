"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { useTranslations } from "next-intl";
import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import {
  ArrowUturnCcwLeft,
  ArrowUturnCwRight,
  Bold,
  Italic,
  Ellipsis,
} from "@/components/icons/gravity";
import { FormatBrush } from "../extensions/writing/components/format-brush";
import { LinkPopover } from "../extensions/link/menu/link-popover";
import { BlockTypeSelector } from "./block-type-selector";
import { FindReplacePopover } from "../extensions/find-and-replace/components/find-replace-popover";
import { ContentInteroperabilityDialog } from "./content-interoperability-dialog";
import { InsertToolsPopover } from "./insert-tools-popover";
import { ToolbarFormattingMenu } from "./toolbar-formatting-menu";

export function FixedToolbar({ dim = false }: { dim?: boolean }) {
  const t = useTranslations("EditorDraft.toolbar");
  const { editor, isReadOnly } = useRichTextEditor();
  const [expanded, setExpanded] = useState(false);
  const secondary = expanded ? "" : "@max-[36rem]:hidden";
  if (!editor || isReadOnly) return null;

  return (
    <div
      className={
        dim
          ? "@container shrink-0 opacity-20 transition-opacity focus-within:opacity-100 hover:opacity-100 motion-reduce:transition-none"
          : "@container shrink-0 transition-opacity motion-reduce:transition-none"
      }
    >
      <RichTextEditor.Toolbar
        aria-label={t("label")}
        className="@max-[36rem]:grid @max-[36rem]:grid-cols-[1fr_auto]"
      >
        <RichTextEditor.ToolbarGroup aria-label={t("blocks")}>
          <BlockTypeSelector />
          <InsertToolsPopover />
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarSeparator orientation="vertical" className="@max-[36rem]:hidden" />
        <RichTextEditor.ToolbarGroup
          aria-label={t("format")}
          className={`col-start-1 row-start-2 ${secondary}`}
        >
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
          <FormatBrush />
          <ToolbarFormattingMenu />
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarGroup
          aria-label={t("undoRedo")}
          className="col-start-2 row-start-1 flex-1 justify-end"
        >
          <RichTextEditor.ActionButton
            aria-label={t("undoAction")}
            tooltip={t("undo")}
            action="undo"
          >
            <ArrowUturnCcwLeft aria-hidden="true" />
          </RichTextEditor.ActionButton>
          <RichTextEditor.ActionButton
            className={expanded ? undefined : "@max-[36rem]:disabled:hidden"}
            aria-label={t("redoAction")}
            tooltip={t("redo")}
            action="redo"
          >
            <ArrowUturnCwRight aria-hidden="true" />
          </RichTextEditor.ActionButton>
          <Button
            size="sm"
            variant={expanded ? "secondary" : "ghost"}
            isIconOnly
            className="@min-[36rem]:hidden"
            aria-label={t("moreTools")}
            aria-expanded={expanded}
            onPress={() => setExpanded((value) => !value)}
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </RichTextEditor.ToolbarGroup>
        <RichTextEditor.ToolbarSeparator orientation="vertical" className="@max-[36rem]:hidden" />
        <RichTextEditor.ToolbarGroup
          aria-label={t("document")}
          className={`col-start-2 row-start-2 justify-end ${secondary}`}
        >
          <span aria-hidden="true" className="text-muted hidden text-xs @min-[45rem]:inline">
            {t("document")}
          </span>
          <FindReplacePopover onShortcut={() => setExpanded(true)} />
          <ContentInteroperabilityDialog />
        </RichTextEditor.ToolbarGroup>
      </RichTextEditor.Toolbar>
    </div>
  );
}
