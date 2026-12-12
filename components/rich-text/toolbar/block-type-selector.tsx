"use client";

import { useTranslations } from "next-intl";

import { ChevronDown, Heading1, Heading2, Heading3, Text } from "@/components/icons/gravity";
import { Button, Dropdown, Label } from "@heroui/react";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";

const BLOCK_TYPES = [
  { id: "paragraph", Icon: Text },
  { id: "heading-1", Icon: Heading1 },
  { id: "heading-2", Icon: Heading2 },
  { id: "heading-3", Icon: Heading3 },
] as const;

type BlockType = (typeof BLOCK_TYPES)[number]["id"];

export function BlockTypeSelector({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const activeBlock = useRichTextEditorState((ctx): BlockType => {
    if (!ctx.editor) return "paragraph";

    if (ctx.editor.isActive("heading", { level: 1 })) return "heading-1";
    if (ctx.editor.isActive("heading", { level: 2 })) return "heading-2";
    if (ctx.editor.isActive("heading", { level: 3 })) return "heading-3";

    return "paragraph";
  });

  const normalizedActiveBlock = activeBlock ?? "paragraph";
  const activeItem =
    BLOCK_TYPES.find((item) => item.id === normalizedActiveBlock) ?? BLOCK_TYPES[0];

  const setBlockType = (key: React.Key) => {
    if (!editor) return;

    const blockType = String(key) as BlockType;
    const chain = editor.chain().focus();

    if (blockType === "paragraph") {
      chain.setParagraph().run();
      return;
    }

    const level = Number(blockType.slice(-1)) as 1 | 2 | 3;
    chain.setHeading({ level }).run();
  };

  return (
    <Dropdown>
      <Button
        aria-label={t("toolbar.blockLabel", { type: t(`slash.commands.${activeItem.id}`) })}
        isDisabled={isDisabled || isReadOnly}
        size="sm"
        variant="ghost"
        className={compact ? "max-[380px]:w-9 max-[380px]:px-0" : undefined}
      >
        <activeItem.Icon aria-hidden="true" className="size-4 shrink-0" />
        <Label
          className={
            compact
              ? "text-xs font-normal max-[380px]:sr-only"
              : "text-xs font-normal @max-[18rem]:sr-only"
          }
        >
          {t(`slash.commands.${activeItem.id}`)}
        </Label>
        {!compact && <ChevronDown aria-hidden="true" className="text-muted size-3" />}
      </Button>
      <Dropdown.Popover
        placement="bottom start"
        className="bg-[var(--glass-pinned-surface,var(--overlay))]"
      >
        <Dropdown.Menu
          aria-label={t("toolbar.chooseBlock")}
          selectedKeys={new Set([normalizedActiveBlock])}
          selectionMode="single"
          onAction={setBlockType}
        >
          {BLOCK_TYPES.map((item) => (
            <Dropdown.Item id={item.id} key={item.id} textValue={t(`slash.commands.${item.id}`)}>
              <item.Icon aria-hidden="true" className="size-4 shrink-0" />
              <Label className="flex-1">{t(`slash.commands.${item.id}`)}</Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
