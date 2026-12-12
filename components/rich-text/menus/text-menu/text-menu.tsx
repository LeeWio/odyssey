import boldIcon from "@iconify-icons/gravity-ui/bold";
import italicIcon from "@iconify-icons/gravity-ui/italic";
import { useTranslations } from "next-intl";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { Icon } from "@iconify/react";
import { BlockTypeSelector } from "../../toolbar/block-type-selector";
import { LinkPopover } from "../../extensions/link/menu/link-popover";
import { BubbleMenu } from "../bubble-menu";
import { ColorFormattingPopover } from "../../extensions/text-style-kit/components/color-formatting-popover";
import { MoreFormattingMenu } from "./components/more-formatting-menu";
import { TypographyPopover } from "../../extensions/text-style-kit/components/typography-popover";
import { useRichTextCommands } from "./hooks/use-rich-text-commands";
import { useTextMenuStates } from "./hooks/use-text-menu-states";

const bubblePosition = { shift: { padding: 6 } };
const toolbarGroupClassName = "shrink-0 max-[380px]:gap-0";
const toolbarDividerClassName = "max-[600px]:hidden";

export function TextMenu() {
  const t = useTranslations("EditorDraft");
  const states = useTextMenuStates();
  const commands = useRichTextCommands();

  return (
    <BubbleMenu
      pluginKey="text-menu"
      shouldShow={states.shouldShow}
      options={bubblePosition}
      toolbarProps={{
        // The bubble provides the Glass backdrop for its ghost toggle buttons.
        className:
          "max-w-[calc(100dvw-1.25rem)] flex-wrap! justify-center gap-0.5! [&_.toggle-button--ghost]:backdrop-filter-none!",
      }}
    >
      <RichTextEditor.ToolbarGroup
        aria-label={t("formatting.typography")}
        className={toolbarGroupClassName}
      >
        <BlockTypeSelector compact />
        <TypographyPopover
          fontFamily={states.fontFamily}
          fontSize={states.fontSize}
          lineHeight={states.lineHeight ?? ""}
          typographyPreset={states.typographyPreset ?? null}
          onFontFamilyChange={commands.setFontFamily}
          onFontSizeChange={commands.setFontSize}
          onLineHeightChange={commands.setLineHeight}
          onPresetChange={commands.applyTypographyPreset}
        />
      </RichTextEditor.ToolbarGroup>

      <RichTextEditor.ToolbarSeparator orientation="vertical" className={toolbarDividerClassName} />

      <RichTextEditor.ToolbarGroup
        aria-label={t("toolbar.format")}
        className={toolbarGroupClassName}
      >
        <RichTextEditor.ToggleButton
          command="bold"
          aria-label={t("toolbar.bold")}
          tooltip={t("toolbar.bold")}
        >
          <Icon aria-hidden="true" icon={boldIcon} />
        </RichTextEditor.ToggleButton>
        <RichTextEditor.ToggleButton
          command="italic"
          aria-label={t("toolbar.italic")}
          tooltip={t("toolbar.italic")}
        >
          <Icon aria-hidden="true" icon={italicIcon} />
        </RichTextEditor.ToggleButton>
      </RichTextEditor.ToolbarGroup>
      <RichTextEditor.ToolbarGroup
        aria-label={t("toolbar.moreFormat")}
        className={toolbarGroupClassName}
      >
        <LinkPopover />
        <ColorFormattingPopover
          textColor={states.textColor}
          highlightColor={states.backgroundColor}
          onTextColorChange={commands.setTextColor}
          onHighlightColorChange={commands.setBackgroundColor}
        />
        <MoreFormattingMenu states={states} commands={commands} />
      </RichTextEditor.ToolbarGroup>
    </BubbleMenu>
  );
}
