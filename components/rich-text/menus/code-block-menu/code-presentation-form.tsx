"use client";

import { codeMenuSurface } from "./code-menu-surface";
import {
  Button,
  ColorArea,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  Description,
  Input,
  Label,
  NumberField,
  Switch,
  TextField,
} from "@heroui/react";
import { useTranslations } from "next-intl";
import { Segment } from "@heroui-pro/react/segment";
import { CODE_NUMBER_LIMITS, type CodePresentation } from "../../code-block/code-presentation";

export type CodeSettingsPage = "typography" | "playback" | "snippetDetails";
export type CodeFileDetails = { fileName?: string | null };
const defaultColors = {
  accent: "#696bf4",
  surface: "#20232c",
  foreground: "#e5e9f2",
};

export function CodePresentationForm({
  page,
  settings,
  onChange,
  details,
  onDetails,
}: {
  page: CodeSettingsPage;
  settings: CodePresentation;
  onChange: (settings: CodePresentation) => void;
  details: CodeFileDetails;
  onDetails: (details: CodeFileDetails) => void;
}) {
  const t = useTranslations("CodeBlock");
  const update = <K extends keyof CodePresentation>(key: K, value: CodePresentation[K]) =>
    onChange({ ...settings, [key]: value });
  if (page === "snippetDetails") {
    return (
      <TextField
        autoFocus
        value={details.fileName ?? ""}
        onChange={(fileName) => onDetails({ fileName })}
      >
        <Label>{t("fileName")}</Label>
        <Input maxLength={120} />
      </TextField>
    );
  }

  const number = (key: keyof typeof CODE_NUMBER_LIMITS, step = 1, disabled = false) => (
    <NumberField
      key={key}
      value={settings[key]}
      onChange={(value) => {
        if (Number.isFinite(value)) update(key, value);
      }}
      minValue={CODE_NUMBER_LIMITS[key][0]}
      maxValue={CODE_NUMBER_LIMITS[key][1]}
      step={step}
      isDisabled={disabled}
      formatOptions={{ useGrouping: false, maximumFractionDigits: 0 }}
    >
      <Label>{t(key)}</Label>
      <NumberField.Group>
        <NumberField.DecrementButton />
        <NumberField.Input />
        <NumberField.IncrementButton />
      </NumberField.Group>
    </NumberField>
  );

  if (page === "playback") {
    return (
      <div className="flex flex-col gap-4">
        {(["morph", "autoplay", "loop", "pauseOnHover"] as const).map((key) => (
          <Switch
            key={key}
            isSelected={settings[key]}
            isDisabled={(key === "loop" || key === "pauseOnHover") && !settings.autoplay}
            onChange={(value) => update(key, value)}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label>{t(key)}</Label>
            </Switch.Content>
          </Switch>
        ))}
        <div className="grid grid-cols-2 gap-3">
          {number("duration", 20)}
          {number("interval", 100, !settings.autoplay)}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {(["fontSize", "lineHeight", "radius", "maxHeight"] as const).map((key) => number(key))}
      </div>
      <div className="grid gap-1.5">
        <Label>{t("longLines")}</Label>
        <Segment
          aria-label={t("longLines")}
          size="sm"
          selectedKey={settings.longLines}
          onSelectionChange={(value) => {
            if (value === "scroll" || value === "fade") update("longLines", value);
          }}
        >
          <Segment.Item id="scroll">{t("options.scroll")}</Segment.Item>
          <Segment.Item id="fade">{t("options.fade")}</Segment.Item>
        </Segment>
      </div>
      <div className="grid gap-2">
        <Label>{t("customColors")}</Label>
        <div className="flex flex-wrap gap-2">
          {(["accent", "surface", "foreground"] as const).map((key) => (
            <ColorPicker
              key={key}
              value={settings[key] || defaultColors[key]}
              onChange={(color) => update(key, color.toString("hex"))}
            >
              <ColorPicker.Trigger aria-label={t(key)}>
                <ColorSwatch />
                <Label>{t(key)}</Label>
              </ColorPicker.Trigger>
              <ColorPicker.Popover className={`grid w-64 gap-3 ${codeMenuSurface}`}>
                <ColorArea
                  colorSpace="hsb"
                  xChannel="saturation"
                  yChannel="brightness"
                  aria-label={t(key)}
                >
                  <ColorArea.Thumb />
                </ColorArea>
                <ColorSlider channel="hue" colorSpace="hsb">
                  <Label>{t("hue")}</Label>
                  <ColorSlider.Track>
                    <ColorSlider.Thumb />
                  </ColorSlider.Track>
                </ColorSlider>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={!settings[key]}
                  onPress={() => update(key, "")}
                >
                  {t("options.auto")}
                </Button>
              </ColorPicker.Popover>
            </ColorPicker>
          ))}
        </div>
        <Description>{t("colorHint")}</Description>
      </div>
    </div>
  );
}
