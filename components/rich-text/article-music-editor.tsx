"use client";

import { useTranslations } from "next-intl";
import { MusicPicker } from "@/features/media/components/music-picker";
import type { ArticleMusic } from "@/lib/features/post";

export function ArticleMusicEditor({
  value,
  isDisabled,
  onChange,
  onPending,
}: {
  value?: ArticleMusic | null;
  isDisabled: boolean;
  onChange: (value: ArticleMusic | null) => void;
  onPending: (pending: boolean) => void;
}) {
  const t = useTranslations("EditorDraft.music");
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div>
        <h3 className="font-semibold">{t("title")}</h3>
        <p className="text-muted text-sm">{t("description")}</p>
      </div>
      <MusicPicker
        tracks={value?.tracks ?? []}
        disabled={isDisabled}
        onPending={onPending}
        onChange={(tracks) => onChange(tracks.length ? { autoplay: true, tracks } : null)}
      />
    </div>
  );
}
