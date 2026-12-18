import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { inspectAudioFile } from "@/components/rich-text/extensions/media/utils/audio-metadata";
import { validateMediaFile } from "@/components/rich-text/extensions/media/storage/media-upload";
import { useUploadFileMutation } from "@/lib/features/file";
import {
  useSaveMusicMutation,
  type MusicDetails,
  type MusicEntry,
} from "@/lib/features/file/music-api";
import type { ArticleMusicTrack } from "@/lib/features/post";

async function readTags(file: File) {
  const { parseBlob, selectCover } = await import("music-metadata");
  const { common, format } = await parseBlob(file);
  const picture = selectCover(common.picture);
  const extension =
    picture &&
    ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[
      picture.format
    ];
  const cover =
    picture && extension && picture.data.length <= 5 * 1024 * 1024
      ? new File([new Uint8Array(picture.data)], `cover.${extension}`, { type: picture.format })
      : null;
  const embedded = common.lyrics?.[0];
  const lyrics = embedded?.syncText?.length
    ? embedded.syncText
        .map((line) => {
          if (line.timestamp === undefined || embedded.timeStampFormat !== 2) return line.text;
          const seconds = line.timestamp / 1000;
          return "[" + Math.floor(seconds / 60) + ":" + (seconds % 60).toFixed(3) + "]" + line.text;
        })
        .join("\n")
    : embedded?.text;
  return {
    lyrics: lyrics?.slice(0, 20000),
    title: common.title,
    artist: common.artist,
    album: common.album,
    duration: format.duration,
    cover,
    unsupportedCover: !!picture && !cover,
  };
}

type Step = "audioStep" | "detailsStep" | "coverStep";
export type ImportJob = {
  file: File;
  step: Step;
  details?: MusicDetails;
  cover?: File | null;
  coverId?: number;
  entry?: MusicEntry;
};

async function request<T>(signal: AbortSignal, action: { abort(): void; unwrap(): Promise<T> }) {
  const abort = () => action.abort();
  signal.addEventListener("abort", abort, { once: true });
  try {
    const value = await action.unwrap();
    signal.throwIfAborted();
    return value;
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

export function useMusicUpload() {
  const t = useTranslations("MusicPlayer");
  const [upload] = useUploadFileMutation();
  const [save] = useSaveMusicMutation();
  const running = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<{ label: string; completed: number; total: number }>();
  const [errors, setErrors] = useState<ImportJob[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rateLimited, setRateLimited] = useState(false);
  useEffect(() => () => running.current?.abort(), []);

  function dismiss() {
    setErrors([]);
    setRateLimited(false);
    setWarnings([]);
  }

  async function uploadTracks(
    jobs: ImportJob[],
    onTrack: (track: ArticleMusicTrack, repair: boolean) => void
  ) {
    if (running.current) return;
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    dismiss();
    const failed: ImportJob[] = [];
    try {
      for (const [index, job] of jobs.entries()) {
        const file = job.file;
        const stage = (step: Step) => {
          job.step = step;
          const count = t("uploading", { index: index + 1, total: jobs.length });
          setProgress({
            label: [count, t(step), file.name].join(" · "),
            completed: index,
            total: jobs.length,
          });
        };
        try {
          if (!job.details) {
            stage("audioStep");
            if (validateMediaFile(file, "audio")) throw new Error();
            const [asset, info, tags] = await Promise.all([
              request(signal, upload({ musicFile: file })),
              inspectAudioFile(file, signal),
              readTags(file).catch(() => null),
            ]);
            signal.throwIfAborted();
            if (!asset.id || !asset.fileType.startsWith("audio/")) throw new Error();
            if (!tags || tags.unsupportedCover) setWarnings((prev) => [...prev, file.name]);
            job.cover = tags?.cover;
            const duration = info.duration ?? tags?.duration;
            job.details = {
              fileId: asset.id,
              initializeOnly: true,
              title: (
                tags?.title?.trim() ||
                file.name.replace(/\.[^.]+$/, "").trim() ||
                file.name
              ).slice(0, 200),
              artist: tags?.artist?.trim().slice(0, 200) ?? "",
              album: tags?.album?.trim().slice(0, 200) ?? "",
              duration: duration && duration > 0 && duration <= 86400 ? duration : null,
              peaks: info.waveformPeaks,
              lyrics: tags?.lyrics,
              coverPending: !!job.cover,
            };
          }
          if (!job.entry) {
            stage("detailsStep");
            job.entry = await request(signal, save(job.details));
            onTrack(job.entry.track, false);
          }
          if (job.cover && job.entry.coverPending) {
            stage("coverStep");
            if (!job.coverId) {
              const image = await request(signal, upload({ musicFile: job.cover }));
              if (!image.id || !image.fileType.startsWith("image/")) throw new Error();
              job.coverId = image.id;
            }
            const updated = await request(
              signal,
              save({ ...job.details, coverId: job.coverId, coverPending: false })
            );
            onTrack(updated.track, true);
          }
        } catch (error) {
          if (signal.aborted) {
            failed.push(...jobs.slice(index));
            break;
          }
          if (error && typeof error === "object" && "status" in error && error.status === 429) {
            setRateLimited(true);
            failed.push(...jobs.slice(index));
            break;
          }
          failed.push(job);
        }
      }
    } finally {
      running.current = null;
      setErrors(failed);
      setProgress(undefined);
    }
  }
  return {
    uploadTracks,
    progress,
    errors,
    warnings,
    rateLimited,
    cancel: () => running.current?.abort(),
    dismiss,
  };
}
