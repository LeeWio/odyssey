"use client";

import { Button, Card, toast } from "@heroui/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { MusicPicker } from "@/features/media/components/music-picker";
import {
  useHomeMusicQuery,
  useSaveHomeMusicMutation,
  type MusicEntry,
} from "@/lib/features/file/music-api";
import type { ArticleMusicTrack } from "@/lib/features/post";

export function MusicLibrary({ onDelete }: { onDelete: (entry: MusicEntry) => void }) {
  const t = useTranslations("MusicPlayer");
  const { data, isError, refetch } = useHomeMusicQuery();
  const [draft, setDraft] = useState<ArticleMusicTrack[]>();
  const [uploading, setUploading] = useState(false);
  const [save, { isLoading }] = useSaveHomeMusicMutation();
  async function submit() {
    if (!draft) return;
    try {
      await save(draft.map((track) => track.fileId)).unwrap();
      setDraft(undefined);
      toast.success(t("savedHome"));
    } catch {
      toast.danger(t("saveError"));
    }
  }
  return (
    <Card>
      <Card.Header>
        <Card.Title>{t("library")}</Card.Title>
        <Card.Description>{t("libraryHint")}</Card.Description>
      </Card.Header>
      <Card.Content>
        {isError ? (
          <Button onPress={() => void refetch()}>{t("retry")}</Button>
        ) : data ? (
          <MusicPicker
            manage
            tracks={draft ?? data}
            onChange={setDraft}
            onPending={setUploading}
            disabled={isLoading}
            onDelete={onDelete}
          />
        ) : (
          <p role="status">{t("loading")}</p>
        )}
      </Card.Content>
      <Card.Footer className="flex-wrap justify-end gap-2">
        {draft && (
          <Button
            variant="ghost"
            isDisabled={isLoading || uploading}
            onPress={() => setDraft(undefined)}
          >
            {t("cancel")}
          </Button>
        )}
        <Button
          isPending={isLoading}
          isDisabled={!draft || uploading}
          onPress={() => void submit()}
        >
          {t("saveHome")}
        </Button>
      </Card.Footer>
    </Card>
  );
}
