"use client";

import {
  Button,
  Checkbox,
  Input,
  Label,
  ProgressBar,
  TextField,
  Tooltip,
  toast,
} from "@heroui/react";
import { Icon } from "@iconify/react";
import add from "@iconify-icons/lucide/plus";
import check from "@iconify-icons/lucide/check";
import pencil from "@iconify-icons/lucide/pencil";
import info from "@iconify-icons/lucide/info";
import trash from "@iconify-icons/lucide/trash-2";
import up from "@iconify-icons/lucide/arrow-up";
import down from "@iconify-icons/lucide/arrow-down";
import play from "@iconify-icons/lucide/play";
import pause from "@iconify-icons/lucide/pause";
import { useDebouncedValue } from "@mantine/hooks";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ACCEPTED_AUDIO_TYPES } from "@/components/rich-text/extensions/media/storage/media-upload";
import { useUploadFileMutation } from "@/lib/features/file";
import {
  useMusicLibraryQuery,
  useSaveMusicMutation,
  type MusicEntry,
} from "@/lib/features/file/music-api";
import type { ArticleMusicTrack as Track } from "@/lib/features/post";
import { MusicBatch } from "./music-batch";
import { useMusicUpload, type ImportJob } from "../hooks/use-music-upload";
import { TrackCover } from "./track-cover";

type Props = {
  tracks: Track[];
  onChange: (tracks: Track[]) => void;
  onPending: (pending: boolean) => void;
  disabled: boolean;
  manage?: boolean;
  onDelete?: (entry: MusicEntry) => void;
};

function Action({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: typeof play;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Tooltip>
      <Button
        size="sm"
        isIconOnly
        variant="ghost"
        aria-label={label}
        isDisabled={disabled}
        onPress={onPress}
      >
        <Icon icon={icon} aria-hidden="true" />
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}

function EditTrack({ entry, close }: { entry: MusicEntry; close: (track?: Track) => void }) {
  const t = useTranslations("MusicPlayer");
  const { track } = entry;
  const [fields, setFields] = useState({
    title: track.title,
    artist: track.artist,
    album: track.album ?? "",
  });
  const [lyrics, setLyrics] = useState(entry.lyrics ?? "");
  const [image, setImage] = useState<File | null>();
  const [save, { isLoading }] = useSaveMusicMutation();
  const [upload, { isLoading: uploading }] = useUploadFileMutation();
  const busy = isLoading || uploading;
  async function submit() {
    try {
      let coverId = entry.coverId;
      if (image === null) coverId = null;
      if (image) {
        const file = await upload({ musicFile: image }).unwrap();
        if (!file.id) throw new Error();
        coverId = file.id;
      }
      const result = await save({
        ...fields,
        expectedVersion: entry.version,
        title: fields.title.trim(),
        fileId: track.fileId,
        coverId,
        lyrics,
        duration: track.duration,
        peaks: track.peaks,
      }).unwrap();
      close(result.track);
    } catch {
      toast.danger(t("saveError"));
    }
  }
  return (
    <div className="flex flex-col gap-3 py-3">
      {(["title", "artist", "album"] as const).map((key) => (
        <TextField
          key={key}
          value={fields[key]}
          onChange={(value) => setFields({ ...fields, [key]: value })}
          isDisabled={busy}
        >
          <Label>{t(key === "title" ? "trackTitle" : key)}</Label>
          <Input maxLength={200} />
        </TextField>
      ))}
      <label className="flex flex-col gap-1 text-sm">
        {t("cover")}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setImage(e.target.files?.[0])}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t("lyrics")} (.lrc)
        <input
          type="file"
          disabled={busy}
          accept=".lrc,text/plain"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              if (file.size > 80000) throw new Error();
              const text = await file.text();
              if (text.length > 20000 || !text.trim()) throw new Error();
              setLyrics(text);
            } catch {
              toast.danger(t("lyricsError"));
            }
          }}
        />
      </label>
      {lyrics && (
        <Button variant="ghost" size="sm" onPress={() => setLyrics("")}>
          {t("removeLyrics")}
        </Button>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {track.cover && image !== null && (
          <Button variant="ghost" size="sm" isDisabled={busy} onPress={() => setImage(null)}>
            {t("removeCover")}
          </Button>
        )}
        <Button variant="secondary" size="sm" isDisabled={busy} onPress={() => close()}>
          {t("cancel")}
        </Button>
        <Button
          size="sm"
          isPending={busy}
          isDisabled={!fields.title.trim()}
          onPress={() => void submit()}
        >
          {t("apply")}
        </Button>
      </div>
    </div>
  );
}

export function MusicPicker({
  tracks,
  onChange,
  onPending,
  disabled,
  manage = false,
  onDelete,
}: Props) {
  const t = useTranslations("MusicPlayer");
  const [open, setOpen] = useState(manage);
  const [query, setQuery] = useState("");
  const [keyword] = useDebouncedValue(query.trim(), 250);
  const [page, setPage] = useState(0);
  // Keep the version that the editor opened, even if the library refetches.
  const [editing, setEditing] = useState<MusicEntry>();
  const library = useMusicLibraryQuery({ keyword, page }, { skip: !open });
  const [batch, setBatch] = useState<MusicEntry[] | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const { uploadTracks, progress, errors, rateLimited, warnings, cancel, dismiss } =
    useMusicUpload();
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [preview, setPreview] = useState<number>();
  const drag = useRef<number | null>(null);
  const busy = disabled || Boolean(progress) || batchBusy;
  const full = tracks.length >= 50;

  const pages = library.currentData?.totalPages;
  if (pages !== undefined && page > Math.max(0, pages - 1)) setPage(Math.max(0, pages - 1));

  function move(from: number, to: number) {
    if (busy || from === to || from < 0 || to < 0 || to >= tracks.length) return;
    const next = tracks.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }
  async function addFiles(files: ImportJob[]) {
    if (!files.length || busy) return;
    if (!manage && files.filter((job) => !job.entry).length + tracks.length > 50) {
      toast.warning(t("limit"));
      return;
    }
    onPending(true);
    let next = tracks;
    try {
      await uploadTracks(files, (track, repair) => {
        if (manage) return;
        if (repair) {
          if (next.some((x) => x.fileId === track.fileId)) {
            next = next.map((x) => (x.fileId === track.fileId ? track : x));
            onChange(next);
          }
          return;
        }
        if (next.some((item) => item.fileId === track.fileId)) {
          toast.warning(t("duplicate"));
          return;
        }
        next = [...next, track];
        onChange(next);
      });
      if (manage) {
        setQuery("");
        setPage(0);
      }
    } finally {
      onPending(false);
    }
  }
  const resume = useEffectEvent(() => {
    if (!busy) void addFiles(errors);
  });
  useEffect(() => {
    if (!rateLimited || busy) return;
    const timer = window.setTimeout(resume, 60_000);
    return () => window.clearTimeout(timer);
  }, [rateLimited, busy]);

  function listen(track: Track) {
    const el = audio.current;
    if (!el) return;
    if (preview === track.fileId) {
      el.pause();
      return;
    }
    el.src = track.src;
    void el
      .play()
      .then(() => setPreview(track.fileId))
      .catch((error) => {
        if (error.name !== "AbortError") toast.danger(t("failed"));
      });
  }
  function summary(track: Track) {
    const duration = Math.floor(track.duration ?? 0);
    return (
      <>
        <TrackCover className="size-9 rounded-lg" track={{ cover: track.cover ?? undefined }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={track.title}>
            {track.title}
          </p>
          <p className="text-muted truncate text-xs">
            {[
              track.artist,
              track.album,
              duration
                ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Action
          icon={preview === track.fileId ? pause : play}
          label={t(preview === track.fileId ? "pause" : "preview") + " " + track.title}
          onPress={() => listen(track)}
        />
      </>
    );
  }
  return (
    <div className={manage ? "grid min-w-0 gap-6 md:grid-cols-2" : "flex min-w-0 flex-col gap-3"}>
      <audio
        ref={audio}
        data-music-preview=""
        hidden
        preload="none"
        onPause={() => setPreview(undefined)}
        onEnded={() => setPreview(undefined)}
      />
      <div className="flex min-w-0 flex-col gap-3">
        <input
          hidden
          ref={input}
          type="file"
          multiple
          accept={[...ACCEPTED_AUDIO_TYPES].join(",")}
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = "";
            void addFiles(files.map((file) => ({ file, step: "audioStep" })));
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          {!manage && (
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={open}
              isDisabled={busy}
              onPress={() => setOpen(!open)}
            >
              {t(open ? "hideLibrary" : "choose")}
            </Button>
          )}
          <Button
            size="sm"
            variant={manage ? "primary" : "tertiary"}
            isDisabled={busy || !!batch || !!errors.length || (!manage && full)}
            onPress={() => input.current?.click()}
          >
            {t("upload")}
          </Button>
          {manage && !batch && (
            <Button
              variant="secondary"
              size="sm"
              isDisabled={busy || !!errors.length}
              onPress={() => {
                setEditing(undefined);
                setBatch([]);
              }}
            >
              {t("batch")}
            </Button>
          )}
          <span className="text-muted text-xs">50 MiB / {t("track")}</span>
        </div>
        {progress && (
          <div className="flex items-center gap-2">
            <ProgressBar
              aria-label={progress.label}
              className="min-w-0 flex-1"
              isIndeterminate={progress.total === 1}
              value={progress.completed}
              maxValue={progress.total}
            >
              <Label className="truncate">{progress.label}</Label>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
            <Button size="sm" variant="ghost" onPress={cancel}>
              {t("cancelUpload")}
            </Button>
          </div>
        )}
        {!!warnings.length && (
          <p className="text-warning text-sm break-words" role="status">
            {t("metadataWarning", { files: warnings.join(", ") })}
          </p>
        )}
        {!!errors.length && (
          <div className="flex flex-col items-start gap-2">
            <div role="alert" className="text-danger max-w-full text-sm break-words">
              <p>{t(rateLimited ? "uploadLimited" : "uploadError")}</p>
              {errors.map(({ file, step }, i) => (
                <p key={i}>
                  {file.name} · {t(step === "coverStep" ? "coverFailed" : step)}
                </p>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                isDisabled={busy}
                onPress={() => void addFiles(errors)}
              >
                {t("retry")}
              </Button>
              <Button variant="ghost" size="sm" isDisabled={busy} onPress={dismiss}>
                {t("dismiss")}
              </Button>
            </div>
          </div>
        )}
        {batch && (
          <MusicBatch
            entries={batch}
            page={library.currentData?.list ?? []}
            tracks={tracks}
            disabled={busy || library.isFetching}
            select={setBatch}
            onChange={onChange}
            onInspect={(entry) => onDelete?.(entry)}
            onPending={(value) => {
              setBatchBusy(value);
              onPending(value);
            }}
          />
        )}
        {open && (
          <>
            <TextField
              aria-label={t("search")}
              isDisabled={batchBusy}
              value={query}
              onChange={(v) => {
                setQuery(v);
                setPage(0);
              }}
            >
              <Input placeholder={t("search")} />
            </TextField>
            <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
              {library.isError ? (
                <Button variant="secondary" onPress={() => void library.refetch()}>
                  {t("retry")}
                </Button>
              ) : library.isFetching && !library.currentData ? (
                <span role="status">{t("loading")}</span>
              ) : !library.currentData?.list.length ? (
                <p className="text-muted text-sm">{t("noResults")}</p>
              ) : (
                library.currentData.list.map((entry) => {
                  const { track } = entry;
                  const selected = tracks.some((x) => x.fileId === track.fileId);
                  return (
                    <div key={track.fileId}>
                      <div className="flex min-w-0 items-center gap-1">
                        {batch && (
                          <Checkbox
                            aria-label={t("selectTrack", { title: track.title })}
                            isDisabled={busy}
                            isSelected={batch.some((x) => x.track.fileId === track.fileId)}
                            onChange={(checked) => {
                              if (checked && batch.length >= 50) {
                                toast.warning(t("limit"));
                                return;
                              }
                              setBatch(
                                checked
                                  ? [...batch, entry]
                                  : batch.filter((x) => x.track.fileId !== track.fileId)
                              );
                            }}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                            </Checkbox.Content>
                          </Checkbox>
                        )}
                        {summary(track)}
                        {manage && !batch && (
                          <>
                            <Action
                              icon={pencil}
                              label={t("edit") + " " + track.title}
                              disabled={busy}
                              onPress={() => setEditing(entry)}
                            />
                            <Action
                              icon={info}
                              label={t("usage") + " " + track.title}
                              disabled={busy}
                              onPress={() => onDelete?.(entry)}
                            />
                          </>
                        )}
                        {!batch && (
                          <Action
                            icon={selected ? check : add}
                            label={
                              t(selected ? "remove" : manage ? "recommend" : "add") +
                              " " +
                              track.title
                            }
                            disabled={busy || (!selected && full)}
                            onPress={() =>
                              onChange(
                                selected
                                  ? tracks.filter((x) => x.fileId !== track.fileId)
                                  : [...tracks, track]
                              )
                            }
                          />
                        )}
                      </div>
                      {editing?.track.fileId === track.fileId && (
                        <EditTrack
                          entry={editing}
                          close={(updated) => {
                            setEditing(undefined);
                            if (updated && selected)
                              onChange(
                                tracks.map((x) => (x.fileId === updated.fileId ? updated : x))
                              );
                          }}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {(page > 0 || (library.currentData?.totalPages ?? 0) > 1) && (
              <div className="flex items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={!page}
                  onPress={() => setPage(page - 1)}
                >
                  {t("prevPage")}
                </Button>
                <span className="text-muted text-xs">
                  {page + 1} / {library.currentData?.totalPages ?? "…"}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={page + 1 >= (library.currentData?.totalPages ?? 0)}
                  onPress={() => setPage(page + 1)}
                >
                  {t("nextPage")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        {(manage || (open && tracks.length > 0)) && (
          <h3 className="font-semibold">
            {t(manage ? "recommendations" : "selectedTracks")} · {tracks.length}
          </h3>
        )}
        {manage && !tracks.length && <p className="text-muted text-sm">{t("recommendHint")}</p>}
        {full && <p role="status">{t("limit")}</p>}
        <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto">
          {tracks.map((track, i) => (
            <li
              key={track.fileId}
              className="flex items-center gap-1"
              draggable={!busy}
              onDragStart={() => {
                drag.current = i;
              }}
              onDragEnd={() => {
                drag.current = null;
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (drag.current !== null) move(drag.current, i);
                drag.current = null;
              }}
            >
              <span className="text-muted text-xs tabular-nums">{i + 1}</span>
              {summary(track)}
              <Action
                icon={up}
                label={t("up") + " " + track.title}
                disabled={busy || !i}
                onPress={() => move(i, i - 1)}
              />
              <Action
                icon={down}
                label={t("down") + " " + track.title}
                disabled={busy || i === tracks.length - 1}
                onPress={() => move(i, i + 1)}
              />
              <Action
                icon={trash}
                label={t("remove") + " " + track.title}
                disabled={busy}
                onPress={() => onChange(tracks.filter((x) => x.fileId !== track.fileId))}
              />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
