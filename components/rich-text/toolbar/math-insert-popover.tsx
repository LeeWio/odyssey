"use client";

import { useTranslations } from "next-intl";

import { Function } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { MathEditorPopover } from "../mathematics/math-editor-popover";

export function MathInsertPopover() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const isUnavailable = !editor || isDisabled || isReadOnly;

  return (
    <MathEditorPopover
      submitLabel={t("toolbar.insert")}
      title={t("toolbar.formula")}
      onSubmit={({ kind, latex }) => {
        if (!editor || isUnavailable) return false;

        return kind === "inline"
          ? editor.chain().focus().insertInlineMath({ latex }).run()
          : editor.chain().focus().insertBlockMath({ latex }).run();
      }}
    >
      <Button
        aria-label={t("toolbar.formula")}
        isDisabled={isUnavailable}
        size="sm"
        variant="ghost"
      >
        <Function aria-hidden="true" className="size-4" />
        {t("slash.commands.equation")}
      </Button>
    </MathEditorPopover>
  );
}
