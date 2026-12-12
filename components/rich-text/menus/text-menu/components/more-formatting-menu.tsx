import codeIcon from "@iconify-icons/gravity-ui/code";
import strikethroughIcon from "@iconify-icons/gravity-ui/strikethrough";
import subscriptIcon from "@iconify-icons/gravity-ui/subscript";
import superscriptIcon from "@iconify-icons/gravity-ui/superscript";
import textAlignCenterIcon from "@iconify-icons/gravity-ui/text-align-center";
import textAlignJustifyIcon from "@iconify-icons/gravity-ui/text-align-justify";
import textAlignLeftIcon from "@iconify-icons/gravity-ui/text-align-left";
import textAlignRightIcon from "@iconify-icons/gravity-ui/text-align-right";
import textIndentIcon from "@iconify-icons/gravity-ui/text-indent";
import textOutdentIcon from "@iconify-icons/gravity-ui/text-outdent";
import underlineIcon from "@iconify-icons/gravity-ui/underline";
import checkIcon from "@iconify-icons/gravity-ui/check";
import ellipsisIcon from "@iconify-icons/gravity-ui/ellipsis";
import { useTranslations } from "next-intl";
import { useRichTextEditor, useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import { Button, Dropdown, Label, Tooltip } from "@heroui/react";
import { Icon } from "@iconify/react";
import type { useRichTextCommands } from "../hooks/use-rich-text-commands";
import type { useTextMenuStates } from "../hooks/use-text-menu-states";

const scripts = [
  { id: "subscript", icon: subscriptIcon },
  { id: "superscript", icon: superscriptIcon },
] as const;

const alignment = [
  { id: "alignLeft", icon: textAlignLeftIcon },
  { id: "alignCenter", icon: textAlignCenterIcon },
  { id: "alignRight", icon: textAlignRightIcon },
  { id: "alignJustify", icon: textAlignJustifyIcon },
] as const;

const indentation = [
  { id: "outdent", icon: textOutdentIcon, availability: "canOutdent" },
  { id: "indent", icon: textIndentIcon, availability: "canIndent" },
] as const;

export function MoreFormattingMenu({
  states,
  commands,
}: {
  states: ReturnType<typeof useTextMenuStates>;
  commands: ReturnType<typeof useRichTextCommands>;
}) {
  const t = useTranslations("EditorDraft");
  const { editor } = useRichTextEditor();
  const marks = useRichTextEditorState(({ editor }) =>
    ["underline", "strike", "code"].filter((mark) => editor.isActive(mark))
  );
  const inline = [
    {
      id: "underline",
      icon: underlineIcon,
      run: () => editor?.chain().focus().toggleUnderline().run(),
    },
    {
      id: "strike",
      icon: strikethroughIcon,
      run: () => editor?.chain().focus().toggleStrike().run(),
    },
    { id: "code", icon: codeIcon, run: () => editor?.chain().focus().toggleCode().run() },
  ] as const;
  const submenus = [
    { id: "script", icon: superscriptIcon, items: scripts },
    { id: "alignment", icon: textAlignLeftIcon, items: alignment },
    { id: "indentation", icon: textIndentIcon, items: indentation },
  ] as const;

  return (
    <Dropdown>
      <Tooltip>
        <Button isIconOnly size="sm" variant="ghost" aria-label={t("formatting.more")}>
          <Icon icon={ellipsisIcon} aria-hidden="true" />
        </Button>
        <Tooltip.Content>{t("toolbar.moreFormat")}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu aria-label={t("toolbar.moreFormat")}>
          <Dropdown.Section selectionMode="multiple" selectedKeys={marks ?? []}>
            {inline.map(({ id, icon, run }) => (
              <Dropdown.Item key={id} id={id} textValue={t(`toolbar.${id}`)} onAction={run}>
                <Icon icon={icon} aria-hidden="true" />
                <Label>{t(`toolbar.${id}`)}</Label>
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
            ))}
          </Dropdown.Section>
          <Dropdown.Item id="formula" onAction={commands.convertSelectionToInlineMath}>
            <Label>{t("formatting.convertFormula")}</Label>
          </Dropdown.Item>
          <Dropdown.Item
            id="clear"
            onAction={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          >
            <Label>{t("formatting.clear")}</Label>
          </Dropdown.Item>
          {submenus.map(({ id, icon, items }) => (
            <Dropdown.SubmenuTrigger key={id}>
              <Dropdown.Item id={id} textValue={t(`formatting.${id}`)}>
                <Icon icon={icon} aria-hidden="true" />
                <Label>{t(`formatting.${id}`)}</Label>
                <Dropdown.SubmenuIndicator />
              </Dropdown.Item>
              <Dropdown.Popover>
                <Dropdown.Menu aria-label={t(`formatting.${id}`)}>
                  {items.map((item) => {
                    const { id, icon } = item;
                    const isDisabled = "availability" in item && !states[item.availability];
                    const isActive = !("availability" in item) && states[item.id];

                    return (
                      <Dropdown.Item
                        key={id}
                        id={id}
                        textValue={t(`formatting.${id}`)}
                        isDisabled={isDisabled}
                        onAction={commands[id]}
                      >
                        <Icon icon={icon} aria-hidden="true" />
                        <Label>{t(`formatting.${id}`)}</Label>
                        {isActive && <Icon icon={checkIcon} aria-label={t("formatting.active")} />}
                      </Dropdown.Item>
                    );
                  })}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown.SubmenuTrigger>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
