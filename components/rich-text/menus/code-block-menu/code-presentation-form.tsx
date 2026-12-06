"use client";

import { ArrowRotateLeft } from "@gravity-ui/icons";
import {
  Button,
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  Disclosure,
  DisclosureGroup,
  Header,
  Input,
  Label,
  NumberField,
  Switch,
  TextField,
  Tooltip,
  parseColor,
} from "@heroui/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Segment } from "@heroui-pro/react/segment";
import { CODE_NUMBER_LIMITS, type CodePresentation } from "../../code-block/code-presentation";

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
        <DisclosureGroup>
          {(["accent", "surface", "foreground"] as const).map((key) => (
            <Disclosure key={key} id={key}>
              <Disclosure.Heading>
                <Button slot="trigger" variant="secondary" fullWidth className="justify-between">
                  <Label>{t(key)}</Label>
                  <span className="text-muted flex min-w-0 items-center gap-2 text-sm font-normal">
                    <span className="truncate">{settings[key] || t("options.inherit")}</span>
                    <ColorSwatch color={settings[key] || "#00000000"} size="xs" />
                  </span>
                  <Disclosure.Indicator />
                </Button>
              </Disclosure.Heading>
              <Disclosure.Content>
                <Disclosure.Body>
                  <ColorPicker
                    aria-label={t(key)}
                    className="w-full flex-col gap-2"
                    value={parseColor(settings[key] || colorStartingPoints[colorMode][key])}
                    onChange={(color) => update(key, color.toString("hex"))}
                  >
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
                          <ColorField.Input />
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
                  </ColorPicker>
                </Disclosure.Body>
              </Disclosure.Content>
            </Disclosure>
          ))}
        </DisclosureGroup>
      </div>
    </div>
  );
}
