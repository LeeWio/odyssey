import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { toast } from "@heroui/react";
import { BucketPaint } from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { copyStyle, paint, type Brush } from "../commands/format";

export function FormatBrush() {
  const t = useTranslations("EditorDraft.writing");
  const [brush, setBrush] = useState<Brush | null>(null);
  const title = t(brush ? "applyStyle" : "brush");
  return (
    <RichTextEditor.CommandButton
      isIconOnly
      aria-label={title}
      tooltip={title}
      variant={brush ? "secondary" : "ghost"}
      onCommand={(editor) => {
        if (!editor.isEditable || editor.view.composing) return;
        if (brush) {
          if (paint(editor, brush)) setBrush(null);
          else toast.warning(t("styleError"));
        } else {
          const style = copyStyle(editor);
          if (style) {
            setBrush(style);
            toast.success(t("brushHint"));
          } else toast.warning(t("styleError"));
        }
        editor.commands.focus();
      }}
    >
      <BucketPaint aria-hidden />
    </RichTextEditor.CommandButton>
  );
}
