"use client";

import { ArrowRotateLeft } from "@/components/icons/gravity";
import {
  Button,
  ColorArea,
  ColorField,
  ColorSlider,
  Header,
  Input,
  Label,
  NumberField,
  Switch,
  TextField,
  Tooltip,
} from "@heroui/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { CellColorPicker } from "@heroui-pro/react/cell-color-picker";
import { Segment } from "@heroui-pro/react/segment";
import { CODE_NUMBER_LIMITS, type CodePresentation } from "../utils/code-presentation";

export type CodeSettingsPage = "typography" | "playback" | "snippetDetails";
export type CodeFileDetails = { fileName?: string | null };
const colorStartingPoints = {
  light: { accent: "#525c70", surface: "#f6f8fc", foreground: "#252c3a" },
  dark: { accent: "#aeb9d0", surface: "#191d26", foreground: "#e5e9f2" },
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
  const { resolvedTheme } = useTheme();
  const colorMode =
    settings.theme === "light" || (settings.theme === "auto" && resolvedTheme === "light")
      ? "light"
      : "dark";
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
        <Input maxLength={120} variant="secondary" />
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
      variant="secondary"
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
            <Switch.Content className="flex w-full justify-between">
              <Label>{t(key)}</Label>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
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
        {(["fontSize", "lineHeight", "maxHeight"] as const).map((key) => number(key))}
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
        <Header>{t("customColors")}</Header>
        {(["accent", "surface", "foreground"] as const).map((key) => (
          <CellColorPicker
            key={key}
            variant="secondary"
            value={settings[key] || colorStartingPoints[colorMode][key]}
            onChange={(color) => update(key, color.toString("hex"))}
          >
            <CellColorPicker.Trigger aria-label={t(key)}>
              <CellColorPicker.Label>{t(key)}</CellColorPicker.Label>
              <CellColorPicker.ValueDisplay>
                {settings[key] ? undefined : t("options.inherit")}
              </CellColorPicker.ValueDisplay>
              <CellColorPicker.Swatch color={settings[key] || "#00000000"} />
            </CellColorPicker.Trigger>
            <CellColorPicker.Popover placement="bottom">
              <ColorArea
                className="self-center"
                colorSpace="hsb"
                xChannel="saturation"
                yChannel="brightness"
                aria-label={t(key)}
              >
                <ColorArea.Thumb />
              </ColorArea>
              <ColorSlider channel="hue" colorSpace="hsb">
                <Label>{t("hue")}</Label>
                <ColorSlider.Output />
                <ColorSlider.Track>
                  <ColorSlider.Thumb />
                </ColorSlider.Track>
              </ColorSlider>
              <div className="flex items-center gap-2">
                <ColorField aria-label={t("hexColor")} className="min-w-0 flex-1">
                  <ColorField.Group variant="secondary" fullWidth>
                    <ColorField.Input
                      onKeyDownCapture={(event) => {
                        // React Aria commits on blur. Escape can unmount the picker
                        // before focus restoration sends that event.
                        if (event.key === "Escape" && !event.nativeEvent.isComposing)
                          event.currentTarget.blur();
                      }}
                    />
                  </ColorField.Group>
                </ColorField>
                <Tooltip>
                  <Button
                    size="sm"
                    variant="ghost"
                    isIconOnly
                    aria-label={t("resetColor")}
                    aria-disabled={!settings[key]}
                    onPress={() => {
                      if (settings[key]) update(key, "");
                    }}
                  >
                    <ArrowRotateLeft aria-hidden="true" />
                  </Button>
                  <Tooltip.Content>{t("resetColor")}</Tooltip.Content>
                </Tooltip>
              </div>
            </CellColorPicker.Popover>
          </CellColorPicker>
        ))}
      </div>
    </div>
  );
}
