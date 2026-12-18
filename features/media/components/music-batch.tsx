"use client";

import { AlertDialog, Button, Input, Label, TextField, toast } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDeleteFileMutation, useLazyGetFileUsageQuery } from "@/lib/features/file";
import { useSaveMusicMutation, type MusicEntry } from "@/lib/features/file/music-api";
import type { ArticleMusicTrack as Track } from "@/lib/features/post";

type Props = {
  entries: MusicEntry[];
  page: MusicEntry[];
  tracks: Track[];
  disabled: boolean;
  select: (entries: MusicEntry[] | null) => void;
  onChange: (tracks: Track[]) => void;
  onPending: (pending: boolean) => void;
  onInspect: (entry: MusicEntry) => void;
};

type Review = { entry: MusicEntry; references: number | null };

export function MusicBatch({
  entries,
  page,
  tracks,
  select,
  disabled,
  onChange,
  onPending,
  onInspect,
}: Props) {
  const t = useTranslations("MusicPlayer");
  const [editing, setEditing] = useState(false);
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [pending, setPending] = useState(false);
  const [review, setReview] = useState<Review[]>();
  const [inspect] = useLazyGetFileUsageQuery();
  const [remove] = useDeleteFileMutation();
  const [save] = useSaveMusicMutation();
  const busy = disabled || pending;
  const inactive = busy || !entries.length;
  const additions = entries.filter(({ track }) => !tracks.some((x) => x.fileId === track.fileId));
  const deletable = review?.filter((row) => row.references === 0) ?? [];
  const pageIds = new Set(page.map((x) => x.track.fileId));
  const elsewhere = entries.filter((x) => !pageIds.has(x.track.fileId));
  const all = page.length > 0 && entries.length === elsewhere.length + page.length;

  function lock(value: boolean) {
    setPending(value);
    onPending(value);
  }

  async function edit() {
    lock(true);
    const updated = new Map<number, Track>();
    try {
      for (const { track, version, coverId, lyrics } of entries) {
        try {
          const result = await save({
            fileId: track.fileId,
            expectedVersion: version,
            title: track.title,
            artist: artist.trim() || track.artist,
            album: album.trim() || track.album,
            duration: track.duration,
            peaks: track.peaks,
            coverId,
            lyrics,
          }).unwrap();
          updated.set(track.fileId, result.track);
        } catch {
          // Keep failed selections for inspection, including edits rejected as stale.
        }
      }
      if (tracks.some((x) => updated.has(x.fileId)))
        onChange(tracks.map((x) => updated.get(x.fileId) ?? x));
      const failed = entries.filter((x) => !updated.has(x.track.fileId));
      if (failed.length) toast.warning(t("batchFailed", { count: failed.length }));
      else toast.success(t("updatedTracks", { count: updated.size }));
      select(failed.length ? failed : null);
    } finally {
      lock(false);
    }
  }

  async function checkUsage() {
    lock(true);
    try {
      const rows: Review[] = [];
      for (const entry of entries) {
        const result = await inspect(entry.fileName, false);
        rows.push({ entry, references: result.error ? null : (result.data?.total ?? null) });
      }
      setReview(rows);
    } finally {
      lock(false);
    }
  }

  async function confirm() {
    lock(true);
    const removed = new Set<number>();
    try {
      for (const { entry } of deletable) {
        const result = await remove({ name: entry.fileName, silent: true });
        if (!result.error) removed.add(entry.track.fileId);
      }
      if (tracks.some((x) => removed.has(x.fileId)))
        onChange(tracks.filter((x) => !removed.has(x.fileId)));
      const remaining = entries.filter((x) => !removed.has(x.track.fileId));
      if (removed.size < deletable.length)
        toast.warning(t("batchFailed", { count: deletable.length - removed.size }));
      if (removed.size) toast.success(t("removedTracks", { count: removed.size }));
      setReview(undefined);
      select(remaining.length ? remaining : null);
    } finally {
      lock(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="text-sm">
          {t("selectionCount", { count: entries.length })}
        </span>
        <Button
          size="sm"
          variant="ghost"
          isDisabled={busy || !page.length}
          onPress={() => {
            if (!all && elsewhere.length + page.length > 50) return toast.warning(t("limit"));
            select(
              all
                ? elsewhere
                : [
                    ...entries,
                    ...page.filter((x) => !entries.some((y) => y.track.fileId === x.track.fileId)),
                  ]
            );
          }}
        >
          {t(all ? "clearPage" : "selectPage")}
        </Button>
        <Button size="sm" variant="ghost" isDisabled={busy} onPress={() => select(null)}>
          {t("cancel")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          isDisabled={inactive || !additions.length}
          onPress={() => {
            if (tracks.length + additions.length > 50) return toast.warning(t("limit"));
            onChange([...tracks, ...additions.map((x) => x.track)]);
            select(null);
          }}
        >
          {t("recommend")}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isDisabled={inactive}
          onPress={() => setEditing(!editing)}
        >
          {t("batchEdit")}
        </Button>
        <Button
          size="sm"
          variant="danger-soft"
          isDisabled={inactive}
          onPress={() => void checkUsage()}
        >
          {t("batchDelete")}
        </Button>
      </div>
      {editing && (
        <div className="grid gap-2">
          <p className="text-muted text-xs">{t("keepBlank")}</p>
          <TextField value={artist} onChange={setArtist} isDisabled={busy}>
            <Label>{t("artist")}</Label>
            <Input maxLength={200} />
          </TextField>
          <TextField value={album} onChange={setAlbum} isDisabled={busy}>
            <Label>{t("album")}</Label>
            <Input maxLength={200} />
          </TextField>
          <Button
            size="sm"
            isDisabled={inactive || !(artist.trim() || album.trim())}
            onPress={() => void edit()}
          >
            {t("apply")}
          </Button>
        </div>
      )}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={!!review}
          onOpenChange={(open) => {
            if (!open && !pending) setReview(undefined);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog>
              <AlertDialog.Header>
                <AlertDialog.Heading>{t("batchDelete")}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>{t("deleteNotice")}</p>
                <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                  {review?.map(({ entry, references }) => (
                    <li className="flex items-center gap-2" key={entry.track.fileId}>
                      <span className="min-w-0 flex-1 break-words">{entry.track.title}</span>
                      {references === 0 ? (
                        t("unused")
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          isDisabled={pending}
                          onPress={() => {
                            setReview(undefined);
                            onInspect(entry);
                          }}
                        >
                          {references === null
                            ? t("unverified")
                            : t("references", { count: references })}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button variant="ghost" isDisabled={pending} onPress={() => setReview(undefined)}>
                  {t("cancel")}
                </Button>
                <Button
                  variant="danger"
                  isPending={pending}
                  isDisabled={!deletable.length}
                  onPress={() => void confirm()}
                >
                  {t("confirmRemoval", { count: deletable.length })}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </>
  );
}
