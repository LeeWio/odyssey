"use client";

import { FieldError, Input, Label, TextField } from "@heroui/react";
import { useTranslations } from "next-intl";
import { canEmbedYoutubeUrl } from "../utils/youtube-url";

export function YoutubeLinkField({
  autoFocus,
  value,
  onChange,
}: {
  autoFocus?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("EditorDraft.video");
  const invalid = Boolean(value) && !canEmbedYoutubeUrl(value);
  return (
    <TextField
      fullWidth
      isRequired
      isInvalid={invalid}
      name="youtube-url"
      value={value}
      onChange={onChange}
    >
      <Label>{t("url")}</Label>
      <Input
        autoFocus={autoFocus}
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        variant="secondary"
        placeholder="https://youtu.be/…"
      />
      {invalid && <FieldError>{t("invalid")}</FieldError>}
    </TextField>
  );
}
