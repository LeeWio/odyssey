"use client";

import { useTranslations } from "next-intl";
import { NumberStepper } from "@heroui-pro/react/number-stepper";
import { memo } from "react";

interface FontSizePickerProps {
  value: string;
  onChange: (value: string) => void;
}

export const FontSizePicker = memo(function FontSizePicker({
  value,
  onChange,
}: FontSizePickerProps) {
  const t = useTranslations("EditorDraft.formatting");
  const isDefault = value === "";
  const numericValue = isDefault ? 16 : parseInt(value, 10) || 16;

  const handleStepChange = (newValue: number) => {
    onChange(`${newValue}px`);
  };

  return (
    <NumberStepper
      aria-label={t("size")}
      value={numericValue}
      onChange={handleStepChange}
      minValue={8}
      maxValue={96}
      size="sm"
    >
      <NumberStepper.Group>
        <NumberStepper.DecrementButton />
        <NumberStepper.Value />
        <NumberStepper.IncrementButton />
      </NumberStepper.Group>
    </NumberStepper>
  );
});

FontSizePicker.displayName = "FontSizePicker";
