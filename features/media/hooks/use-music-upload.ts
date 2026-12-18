import { useState } from "react";
import { useTranslations } from "next-intl";
import { inspectAudioFile } from "@/components/rich-text/extensions/media/utils/audio-metadata";
import { validateMediaFile } from "@/components/rich-text/extensions/media/storage/media-upload";
import { useUploadFileMutation } from "@/lib/features/file";
import { useSaveMusicMutation } from "@/lib/features/file/music-api";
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
  };
}

export function useMusicUpload() {
  const t = useTranslations("MusicPlayer");
  const [upload] = useUploadFileMutation();
  const [save] = useSaveMusicMutation();
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<File[]>([]);
  const [rateLimited, setRateLimited] = useState(false);
  async function uploadTracks(files: File[], onTrack: (track: ArticleMusicTrack) => void) {
    setErrors([]);
    setRateLimited(false);
    try {
      for (const [index, file] of files.entries()) {
        setProgress(t("uploading", { index: index + 1, total: files.length }));
        try {
          if (validateMediaFile(file, "audio")) throw new Error();
          const [asset, info, tags] = await Promise.all([
            upload(file).unwrap(),
            inspectAudioFile(file, new AbortController().signal),
            readTags(file).catch(() => null),
          ]);
          if (!asset.id || !asset.fileType.startsWith("audio/")) throw new Error();
          const coverId = tags?.cover
            ? (
                await upload(tags.cover)
                  .unwrap()
                  .catch(() => null)
              )?.id
            : undefined;
          const duration = info.duration ?? tags?.duration;
          const { track } = await save({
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
            coverId,
            lyrics: tags?.lyrics,
          }).unwrap();
          onTrack(track);
        } catch (error) {
          if (error && typeof error === "object" && "status" in error && error.status === 429) {
            setRateLimited(true);
            setErrors((current) => [...current, ...files.slice(index)]);
            break;
          }
          setErrors((current) => [...current, file]);
        }
      }
    } finally {
      setProgress("");
    }
  }
  return { uploadTracks, progress, errors, rateLimited };
}
