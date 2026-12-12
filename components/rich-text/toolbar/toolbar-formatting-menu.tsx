import { Button, Dropdown, Label, Tooltip } from "@heroui/react";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import {
  Code,
  CurlyBrackets,
  Ellipsis,
  ListCheck,
  ListOl,
  ListUl,
  QuoteOpen,
  Strikethrough,
  Underline,
} from "@/components/icons/gravity";

const formats = [
  { node: "underline", command: "toggleUnderline", label: "toolbar.underline", Icon: Underline },
  { node: "strike", command: "toggleStrike", label: "toolbar.strike", Icon: Strikethrough },
  { node: "code", command: "toggleCode", label: "toolbar.code", Icon: Code },
  {
    node: "bulletList",
    command: "toggleBulletList",
    label: "slash.commands.bullet-list",
    Icon: ListUl,
  },
  {
    node: "orderedList",
    command: "toggleOrderedList",
    label: "slash.commands.ordered-list",
    Icon: ListOl,
  },
  {
    node: "taskList",
    command: "toggleTaskList",
    label: "slash.commands.task-list",
    Icon: ListCheck,
  },
  {
    node: "blockquote",
    command: "toggleBlockquote",
    label: "slash.commands.blockquote",
    Icon: QuoteOpen,
  },
  {
    node: "codeBlock",
    command: "toggleCodeBlock",
    label: "slash.commands.code-block",
    Icon: CurlyBrackets,
  },
] as const;

export function ToolbarFormattingMenu() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  return (
    <Dropdown>
      <Tooltip>
        <Button
          size="sm"
          variant="ghost"
          isIconOnly
          aria-label={t("toolbar.moreFormat")}
          isDisabled={!editor || isDisabled || isReadOnly}
        >
          <Ellipsis aria-hidden="true" />
        </Button>
        <Tooltip.Content>{t("toolbar.moreFormat")}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover
        placement="bottom start"
        className="max-h-[min(28rem,65dvh)] overflow-y-auto bg-[var(--glass-pinned-surface,var(--overlay))]"
      >
        <FormattingOptions />
      </Dropdown.Popover>
    </Dropdown>
  );
}

function FormattingOptions() {
  const t = useTranslations("EditorDraft");
  const { editor } = useRichTextEditor();
  const states = useRichTextEditorState(({ editor }) => ({
    active: formats.filter((item) => editor?.isActive(item.node)).map((item) => item.node),
    disabled: formats.filter((item) => !editor?.can()[item.command]()).map((item) => item.node),
  }));
  return (
    <Dropdown.Menu
      aria-label={t("toolbar.moreFormat")}
      selectionMode="multiple"
      shouldCloseOnSelect
      selectedKeys={states?.active ?? []}
      disabledKeys={states?.disabled}
      onAction={(key) => {
        const item = formats.find((entry) => entry.node === key);
        if (item && editor) editor.chain().focus()[item.command]().run();
      }}
    >
      {formats.map(({ node, label, Icon }) => (
        <Dropdown.Item key={node} id={node} textValue={t(label)}>
          <Icon aria-hidden="true" className="text-muted size-4" />
          <Label className="flex-1">{t(label)}</Label>
          <Dropdown.ItemIndicator />
        </Dropdown.Item>
      ))}
    </Dropdown.Menu>
  );
}
