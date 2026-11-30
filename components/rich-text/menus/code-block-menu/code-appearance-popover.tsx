"use client";

import { codeMenuSurface } from "./code-menu-surface";
import { Button, Label, Popover, Switch, Tooltip } from "@heroui/react";
import { Segment } from "@heroui-pro/react/segment";
import { LayoutHeaderCells } from "@gravity-ui/icons";
import { useTranslations } from "next-intl";
import { CODE_BLOCK_CHROMES, type CodeBlockChrome } from "../../code-block/code-block-chrome";
import { CODE_BLOCK_FRAMES, type CodeBlockFrame } from "../../code-block/code-block-frame";
import type { CodePresentation } from "../../code-block/code-presentation";

type AppearanceProps = {
  chrome: CodeBlockChrome;
  frame: CodeBlockFrame;
  settings: CodePresentation;
  showLineNumbers: boolean;
  onChrome: (value: CodeBlockChrome) => void;
  onFrame: (value: CodeBlockFrame) => void;
  onLineNumbers: (value: boolean) => void;
  onSetting: <K extends keyof CodePresentation>(key: K, value: CodePresentation[K]) => void;
  settingsButton: (button: HTMLButtonElement | null) => void;
  onReset: () => void;
};

export function CodeAppearancePopover({
  chrome,
  frame,
  settings,
  showLineNumbers,
  onChrome,
  onFrame,
  onLineNumbers,
  onSetting,
  settingsButton,
  onReset,
}: AppearanceProps) {
  const t = useTranslations("CodeBlock");
  const pick = <T extends string>(
    label: string,
    options: readonly T[],
    value: T,
    onChange: (value: T) => void,
    renderLabel: (value: T) => string
  ) => (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Segment
        aria-label={label}
        size="sm"
        className="w-full"
        selectedKey={value}
        onSelectionChange={(key) => {
          const option = options.find((value) => value === key);
          if (option) onChange(option);
        }}
      >
        {options.map((id) => (
          <Segment.Item key={id} id={id}>
            {renderLabel(id)}
          </Segment.Item>
        ))}
      </Segment>
    </div>
  );

  return (
    <Popover>
      <Tooltip>
        <Button ref={settingsButton} size="sm" variant="ghost" isIconOnly aria-label={t("chrome")}>
          <LayoutHeaderCells aria-hidden="true" />
        </Button>
        <Tooltip.Content>{t("chrome")}</Tooltip.Content>
      </Tooltip>
      <Popover.Content
        placement="bottom end"
        className={`w-72 max-w-[calc(100dvw-1.5rem)] ${codeMenuSurface}`}
      >
        <Popover.Dialog
          aria-label={t("chrome")}
          className="flex max-h-[min(36rem,75dvh)] flex-col gap-3 overflow-y-auto"
        >
          <Popover.Heading>{t("chrome")}</Popover.Heading>
          {pick(t("layout"), CODE_BLOCK_CHROMES, chrome, onChrome, (id) =>
            t(`chromeOptions.${id}`)
          )}
          {pick(t("frame"), CODE_BLOCK_FRAMES, frame, onFrame, (id) => t(`frameOptions.${id}`))}
          {pick(
            t("theme"),
            ["auto", "light", "dark"],
            settings.theme,
            (theme) => onSetting("theme", theme),
            (id) => t(`options.${id}`)
          )}
          {chrome === "windows" && (
            <>
              {pick(
                t("dots"),
                ["mono", "color"],
                settings.dots,
                (dots) => onSetting("dots", dots),
                (id) => t(`options.${id}`)
              )}
              {pick(
                t("height"),
                ["stable", "adaptive"],
                settings.height,
                (height) => onSetting("height", height),
                (id) => t(`options.${id}`)
              )}
            </>
          )}
          <div className="grid gap-2">
            <Switch size="sm" isSelected={showLineNumbers} onChange={onLineNumbers}>
              <Switch.Content className="flex w-full justify-between">
                <Label>{t("showLineNumbers")}</Label>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Content>
            </Switch>
            {chrome !== "none" && (
              <Switch
                size="sm"
                isSelected={settings.copyable}
                onChange={(copyable) => onSetting("copyable", copyable)}
              >
                <Switch.Content className="flex w-full justify-between">
                  <Label>{t("copyable")}</Label>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            )}
          </div>
          <Button size="sm" variant="ghost" className="self-start" onPress={onReset}>
            {t("resetPresentation")}
          </Button>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
