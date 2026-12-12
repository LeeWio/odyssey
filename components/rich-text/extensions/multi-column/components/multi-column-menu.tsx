"use client";

import { useTranslations } from "next-intl";
import { Button, Dropdown, Label } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { LayoutColumns, LayoutColumns3 } from "@/components/icons/gravity";

export function MultiColumnMenu() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  return (
    <Dropdown>
      <Button
        size="sm"
        variant="ghost"
        aria-label={t("toolbar.columns")}
        isDisabled={!editor || isDisabled || isReadOnly}
      >
        <LayoutColumns aria-hidden="true" />
        {t("slash.commands.columns")}
      </Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          aria-label={t("toolbar.columns")}
          onAction={(key) =>
            editor
              ?.chain()
              .focus()
              .insertColumns(key === "two" ? 2 : 3)
              .run()
          }
        >
          <Dropdown.Item id="two" textValue={t("toolbar.columns2")}>
            <LayoutColumns aria-hidden="true" />
            <Label>{t("toolbar.columns2")}</Label>
          </Dropdown.Item>
          <Dropdown.Item id="three" textValue={t("toolbar.columns3")}>
            <LayoutColumns3 aria-hidden="true" />
            <Label>{t("toolbar.columns3")}</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
