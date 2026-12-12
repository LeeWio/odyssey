import paletteIcon from "@iconify-icons/gravity-ui/palette";
import shuffleIcon from "@iconify-icons/gravity-ui/shuffle";
import baselineIcon from "@iconify-icons/lucide/baseline";
import highlighterIcon from "@iconify-icons/lucide/highlighter";
import { useTranslations } from "next-intl";
import {
  Button,
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  Label,
  ListBox,
  Popover,
  Select,
  Tooltip,
  parseColor,
  type ColorChannel,
  type ColorSpace,
} from "@heroui/react";
import { Segment } from "@heroui-pro/react/segment";
import { Icon } from "@iconify/react";
import { useState } from "react";

const textPresets = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
];

const highlightPresets = [
  "#fef08a",
  "#bbf7d0",
  "#a5f3fc",
  "#bfdbfe",
  "#ddd6fe",
  "#fbcfe8",
  "#fecdd3",
  "#e5e7eb",
  "#ffffff",
];

const colorChannels: Record<ColorSpace, ColorChannel[]> = {
  hsl: ["hue", "saturation", "lightness"],
  hsb: ["hue", "saturation", "brightness"],
  rgb: ["red", "green", "blue"],
};

function HighlightColorFields() {
  const t = useTranslations("EditorDraft.color");
  const [space, setSpace] = useState<ColorSpace>("hsl");

  return (
    <>
      <ColorSlider channel="hue" colorSpace="hsb" className="w-full">
        <Label>{t("hue")}</Label>
        <ColorSlider.Output />
        <ColorSlider.Track>
          <ColorSlider.Thumb />
        </ColorSlider.Track>
      </ColorSlider>
      <Select
        aria-label={t("space")}
        fullWidth
        value={space}
        variant="secondary"
        onChange={(value) => {
          if (value === "hsl" || value === "hsb" || value === "rgb") setSpace(value);
        }}
      >
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {Object.keys(colorChannels).map((space) => (
              <ListBox.Item key={space} id={space} textValue={space.toUpperCase()}>
                {space.toUpperCase()}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <div className="grid w-full grid-cols-3 gap-2">
        {colorChannels[space].map((channel) => (
          <ColorField
            key={channel}
            aria-label={channel}
            channel={channel}
            colorSpace={space}
            fullWidth
          >
            <ColorField.Group variant="secondary">
              <ColorField.Input className="min-w-0 tabular-nums" />
            </ColorField.Group>
          </ColorField>
        ))}
      </div>
    </>
  );
}

export function ColorFormattingPopover({
  textColor,
  highlightColor,
  onTextColorChange,
  onHighlightColorChange,
}: {
  textColor: string;
  highlightColor: string;
  onTextColorChange: (value: string) => void;
  onHighlightColorChange: (value: string) => void;
}) {
  const t = useTranslations("EditorDraft.color");
  const [target, setTarget] = useState<"text" | "highlight">("text");
  const isHighlight = target === "highlight";
  const label = t(isHighlight ? "highlight" : "textColor");
  const value = isHighlight ? highlightColor || "#ffffff" : textColor || "#000000";
  const presets = isHighlight ? highlightPresets : textPresets;
  const onChange = isHighlight ? onHighlightColorChange : onTextColorChange;

  function shuffleTextColor() {
    const hue = Math.floor(Math.random() * 360);
    const saturation = Math.floor(Math.random() * 50) + 50;
    const lightness = Math.floor(Math.random() * 30) + 40;

    onTextColorChange(parseColor(`hsl(${hue}, ${saturation}%, ${lightness}%)`).toString("hex"));
  }

  return (
    <Popover>
      <Tooltip>
        <Button isIconOnly size="sm" variant="ghost" aria-label={t("heading")}>
          <Icon icon={paletteIcon} aria-hidden="true" />
        </Button>
        <Tooltip.Content>{t("color")}</Tooltip.Content>
      </Tooltip>
      <Popover.Content placement="bottom end" className="w-64">
        <Popover.Dialog aria-label={t("heading")} className="flex flex-col items-center gap-3">
          <Segment
            aria-label={t("target")}
            className="w-full"
            selectedKey={target}
            size="sm"
            onSelectionChange={(key) => {
              if (key === "text" || key === "highlight") setTarget(key);
            }}
          >
            <Segment.Item id="text">
              <Icon icon={baselineIcon} aria-hidden="true" />
              {t("text")}
            </Segment.Item>
            <Segment.Item id="highlight">
              <Icon icon={highlighterIcon} aria-hidden="true" />
              {t("highlight")}
            </Segment.Item>
          </Segment>

          <ColorPicker
            className="w-full flex-col items-center gap-2"
            value={parseColor(value)}
            onChange={(color) => onChange(color.toString("hex"))}
          >
            <ColorSwatchPicker
              aria-label={t("presets", { label })}
              size="xs"
              className="justify-center"
            >
              {presets.map((color) => (
                <ColorSwatchPicker.Item key={color} color={color}>
                  <ColorSwatchPicker.Swatch />
                </ColorSwatchPicker.Item>
              ))}
            </ColorSwatchPicker>

            <ColorArea
              aria-label={t("area", { label })}
              colorSpace="hsb"
              xChannel="saturation"
              yChannel="brightness"
            >
              <ColorArea.Thumb />
            </ColorArea>

            {isHighlight ? (
              <HighlightColorFields />
            ) : (
              <>
                <div className="flex w-full items-center gap-2">
                  <ColorSlider
                    aria-label={t("hue")}
                    channel="hue"
                    colorSpace="hsb"
                    className="min-w-0 flex-1"
                  >
                    <ColorSlider.Track>
                      <ColorSlider.Thumb />
                    </ColorSlider.Track>
                  </ColorSlider>
                  <Tooltip>
                    <Button
                      isIconOnly
                      aria-label={t("shuffle")}
                      size="sm"
                      variant="ghost"
                      onPress={shuffleTextColor}
                    >
                      <Icon icon={shuffleIcon} aria-hidden="true" />
                    </Button>
                    <Tooltip.Content>{t("shuffle")}</Tooltip.Content>
                  </Tooltip>
                </div>

                <ColorField aria-label={t("hex")} fullWidth>
                  <ColorField.Group variant="secondary">
                    <ColorField.Prefix>
                      <ColorSwatch size="xs" />
                    </ColorField.Prefix>
                    <ColorField.Input className="min-w-0" />
                  </ColorField.Group>
                </ColorField>
              </>
            )}
          </ColorPicker>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
