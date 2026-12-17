import { Bold, Code, Eraser, Italic } from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { FormatBrush } from "../../extensions/writing/components/format-brush";
import { BlockTypeSelector } from "../../toolbar/block-type-selector";
import { LinkPopover } from "../../extensions/link/menu/link-popover";
import { BubbleMenu } from "../bubble-menu";
import { ColorFormattingPopover } from "../../extensions/text-style-kit/components/color-formatting-popover";
import { MoreFormattingMenu } from "./components/more-formatting-menu";
import { TypographyPopover } from "../../extensions/text-style-kit/components/typography-popover";
import { useRichTextCommands } from "./hooks/use-rich-text-commands";
import { useTextMenuStates } from "./hooks/use-text-menu-states";

const bubblePosition = { shift: { padding: 6 } };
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
        className: "max-w-[calc(100dvw-1.25rem)] flex-wrap justify-center max-[30rem]:max-w-52",
      }}
    >
      <RichTextEditor.ToolbarGroup aria-label={t("formatting.typography")} className="shrink-0">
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

      <RichTextEditor.ToolbarGroup aria-label={t("toolbar.format")} className="shrink-0">
        <RichTextEditor.ToggleButton
          command="bold"
          aria-label={t("toolbar.bold")}
          tooltip={t("toolbar.bold")}
        >
          <Bold aria-hidden="true" />
        </RichTextEditor.ToggleButton>
        <RichTextEditor.ToggleButton
          command="italic"
          aria-label={t("toolbar.italic")}
          tooltip={t("toolbar.italic")}
        >
          <Italic aria-hidden="true" />
        </RichTextEditor.ToggleButton>
        <RichTextEditor.ToggleButton
          command="code"
          aria-label={t("toolbar.code")}
          tooltip={t("toolbar.code")}
        >
          <Code aria-hidden="true" />
        </RichTextEditor.ToggleButton>
      </RichTextEditor.ToolbarGroup>

      <RichTextEditor.ToolbarSeparator orientation="vertical" className={toolbarDividerClassName} />

      <RichTextEditor.ToolbarGroup aria-label={t("toolbar.moreFormat")} className="shrink-0">
        <LinkPopover />
        <ColorFormattingPopover
          textColor={states.textColor}
          highlightColor={states.backgroundColor}
          onTextColorChange={commands.setTextColor}
          onHighlightColorChange={commands.setBackgroundColor}
        />
        <FormatBrush />
        <RichTextEditor.ActionButton
          action="clearFormatting"
          aria-label={t("formatting.clear")}
          tooltip={t("formatting.clear")}
        >
          <Eraser aria-hidden="true" />
        </RichTextEditor.ActionButton>
        <MoreFormattingMenu states={states} commands={commands} />
      </RichTextEditor.ToolbarGroup>
    </BubbleMenu>
  );
}
