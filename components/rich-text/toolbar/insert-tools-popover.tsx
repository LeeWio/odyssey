import { useLocale, useTranslations } from "next-intl";
import { Button, Popover } from "@heroui/react";
import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { CircleChevronDown, Comment, Minus, Picture, Plus } from "@gravity-ui/icons";
import { useEffect, useState } from "react";
import { selectedCallout, setCallout } from "../extensions/callout";
import { EmojiToolbarPicker } from "./emoji-picker";
import { MathInsertPopover } from "./math-insert-popover";
import { MultiColumnMenu } from "./multi-column-menu";
import { TableSelector } from "./table-selector";

export function InsertToolsPopover() {
  const t = useTranslations("EditorDraft");
  const locale = useLocale();
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!editor || !open) return;
    const close = () => setOpen(false);
    editor.on("update", close);
    return () => {
      editor.off("update", close);
    };
  }, [editor, open]);

  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button size="sm" variant="secondary" isDisabled={!editor || isDisabled || isReadOnly}>
        <Plus aria-hidden="true" className="size-4" />
        {t("toolbar.insert")}
      </Button>
      <Popover.Content
        placement="bottom start"
        className="bg-[var(--glass-pinned-surface,var(--overlay))]"
      >
        <Popover.Dialog
          aria-label={t("toolbar.insert")}
          className="grid w-[min(18rem,calc(100dvw-3rem))] grid-cols-2 gap-1 p-1 [&_button]:justify-start"
        >
          <RichTextEditor.CommandButton
            isIconOnly={false}
            variant="ghost"
            aria-label={t("insertCallout")}
            isDisabled={(editor) =>
              Boolean(selectedCallout(editor.state.selection)) || !editor.can().wrapIn("callout")
            }
            onCommand={(editor) => setCallout(editor, "note", locale)}
          >
            <Comment aria-hidden="true" />
            {t("callout")}
          </RichTextEditor.CommandButton>
          <RichTextEditor.CommandButton
            isIconOnly={false}
            variant="ghost"
            aria-label={t("toolbar.image")}
            isDisabled={(editor) => !editor.can().setImageUpload()}
            onCommand={(editor) => editor.chain().focus().setImageUpload().run()}
          >
            <Picture aria-hidden="true" />
            {t("slash.commands.image")}
          </RichTextEditor.CommandButton>
          <TableSelector
            onSelect={(rows, cols) =>
              editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
            }
          />
          <MultiColumnMenu />
          <MathInsertPopover />
          <EmojiToolbarPicker />
          <RichTextEditor.CommandButton
            isIconOnly={false}
            variant="ghost"
            aria-label={t("slash.commands.details")}
            isActive={(editor) => editor.isActive("details")}
            isDisabled={(editor) =>
              editor.isActive("details") ? !editor.can().unsetDetails() : !editor.can().setDetails()
            }
            onCommand={(editor) =>
              editor.isActive("details")
                ? editor.chain().focus().unsetDetails().run()
                : editor
                    .chain()
                    .focus()
                    .setDetails()
                    .updateAttributes("details", { open: true })
                    .run()
            }
          >
            <CircleChevronDown aria-hidden="true" />
            {t("slash.commands.details")}
          </RichTextEditor.CommandButton>
          <RichTextEditor.CommandButton
            isIconOnly={false}
            variant="ghost"
            aria-label={t("slash.commands.divider")}
            isDisabled={(editor) => !editor.can().setHorizontalRule()}
            onCommand={(editor) => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus aria-hidden="true" />
            {t("slash.commands.divider")}
          </RichTextEditor.CommandButton>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
