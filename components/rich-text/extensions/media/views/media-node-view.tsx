"use client";

import musicNoteIcon from "@iconify-icons/gravity-ui/music-note";
import paperclipIcon from "@iconify-icons/gravity-ui/paperclip";
import { useTranslations } from "next-intl";
import { Link, Surface, Typography, toast } from "@heroui/react";
import { DropZone, ItemCard } from "@heroui-pro/react";
import { Icon } from "@iconify/react";
import { closeHistory } from "@tiptap/pm/history";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import type { DropZoneProps } from "react-aria-components";
import { useCallback, useEffect, useRef, useState } from "react";

import { useUploadFileMutation } from "@/lib/features/file";
import { AudioPlayerBlock } from "../components/audio-player-block";
import { audioSource } from "../utils/audio-attributes";
import { inspectAudioFile } from "../utils/audio-metadata";
import {
  ACCEPTED_AUDIO_TYPES,
  claimMediaUpload,
  clearMediaUpload,
  failMediaUpload,
  getMediaUpload,
  queueMediaUpload,
  registerMediaUploadAbort,
  releaseMediaUpload,
  retryMediaUpload,
  validateMediaFile,
  type MediaKind,
} from "../storage/media-upload";

type DropEvent = Parameters<NonNullable<DropZoneProps["onDrop"]>>[0];

interface ActiveUpload {
  abort: () => void;
  id: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(fileName: string): string {
  const extension = fileName.split(".").pop();
  return extension && extension !== fileName ? extension.toUpperCase() : "FILE";
}

export function MediaNodeView({
  deleteNode,
  editor,
  getPos,
  node,
  updateAttributes,
}: NodeViewProps) {
  const t = useTranslations("EditorDraft.media");
  const kind = node.type.name as Exclude<MediaKind, "image">;
  const rawSrc = typeof node.attrs.src === "string" ? node.attrs.src : "";
  const src = kind === "audio" ? audioSource(rawSrc) : rawSrc;
  const fileName = typeof node.attrs.fileName === "string" ? node.attrs.fileName : "";
  const fileSize = typeof node.attrs.fileSize === "number" ? node.attrs.fileSize : 0;
  const uploadId = typeof node.attrs.uploadId === "string" ? node.attrs.uploadId : null;
  const [, setUploadVersion] = useState(0);
  const [uploadFile] = useUploadFileMutation();
  const activeUploadRef = useRef<ActiveUpload | null>(null);
  const uploadCleanupRef = useRef<{ id: string; timer: number } | null>(null);

  const refreshUpload = useCallback(() => setUploadVersion((version) => version + 1), []);

  const cancelUpload = useCallback(
    (id: string, removeEmptyNode = false) => {
      if (activeUploadRef.current?.id === id) {
        activeUploadRef.current.abort();
        activeUploadRef.current = null;
      }
      clearMediaUpload(editor, id);
      if (removeEmptyNode && !src) {
        deleteNode();
      } else if (kind === "audio" && src) {
        const position = getPos();
        if (typeof position === "number") {
          editor.view.dispatch(
            editor.state.tr
              .setNodeAttribute(position, "uploadId", null)
              .setMeta("addToHistory", false)
          );
        }
      } else {
        updateAttributes({ uploadId: null });
      }
    },
    [deleteNode, editor, getPos, kind, src, updateAttributes]
  );

  const beginUpload = useCallback(
    async (id: string, retry = false) => {
      const queuedUpload = retry ? retryMediaUpload(editor, id) : claimMediaUpload(editor, id);
      if (!queuedUpload) return;

      const validationError = validateMediaFile(queuedUpload.file, queuedUpload.kind);
      if (validationError) {
        failMediaUpload(editor, id, validationError);
        refreshUpload();
        return;
      }

      const request = uploadFile(queuedUpload.file);
      const metadataAbort = new AbortController();
      const metadata =
        kind === "audio" ? inspectAudioFile(queuedUpload.file, metadataAbort.signal) : null;
      const abort = () => {
        metadataAbort.abort();
        request.abort();
      };
      const activeUpload = { abort, id };
      activeUploadRef.current = activeUpload;
      registerMediaUploadAbort(editor, id, abort);
      refreshUpload();

      try {
        const response = await request.unwrap();
        const audioMetadata = await metadata;
        const position = getPos();
        const target = typeof position === "number" ? editor.state.doc.nodeAt(position) : null;
        if (
          activeUploadRef.current !== activeUpload ||
          typeof position !== "number" ||
          target?.type.name !== kind ||
          target.attrs.uploadId !== id
        )
          return;
        if (kind === "audio" && !audioSource(response.fileUrl))
          throw new Error("Invalid audio source");

        clearMediaUpload(editor, id);
        activeUploadRef.current = null;
        const attributes = {
          fileName: response.originalName || queuedUpload.file.name,
          fileSize: response.fileSize,
          mimeType: response.fileType,
          src: response.fileUrl,
          ...audioMetadata,
        };
        if (kind === "audio" && audioSource(target.attrs.src)) {
          // Keep the pending upload marker outside the undo history of the replacement.
          const transaction = closeHistory(editor.state.tr);
          for (const [key, value] of Object.entries(attributes)) {
            transaction.setNodeAttribute(position, key, value);
          }
          editor.view.dispatch(transaction);
          const current = editor.state.doc.nodeAt(position);
          if (current?.type.name === kind && current.attrs.uploadId === id) {
            editor.view.dispatch(
              editor.state.tr
                .setNodeAttribute(position, "uploadId", null)
                .setMeta("addToHistory", false)
            );
          }
        } else {
          updateAttributes({ ...attributes, uploadId: null });
        }
      } catch {
        if (activeUploadRef.current !== activeUpload) return;
        failMediaUpload(editor, id, t("failure"));
        refreshUpload();
      } finally {
        metadataAbort.abort();
        if (activeUploadRef.current === activeUpload) activeUploadRef.current = null;
      }
    },
    [editor, getPos, kind, refreshUpload, updateAttributes, uploadFile, t]
  );

  useEffect(() => {
    if (!uploadId) return;

    const queuedCleanup = uploadCleanupRef.current;
    if (queuedCleanup?.id === uploadId) {
      window.clearTimeout(queuedCleanup.timer);
      uploadCleanupRef.current = null;
    }

    const startTimer = window.setTimeout(() => void beginUpload(uploadId), 0);

    return () => {
      window.clearTimeout(startTimer);

      if (activeUploadRef.current?.id === uploadId) {
        activeUploadRef.current.abort();
        activeUploadRef.current = null;
        releaseMediaUpload(editor, uploadId);
      }

      const cleanupTimer = window.setTimeout(() => {
        if (getMediaUpload(editor, uploadId)?.status !== "uploading") {
          clearMediaUpload(editor, uploadId);
        }

        if (uploadCleanupRef.current?.timer === cleanupTimer) {
          uploadCleanupRef.current = null;
        }
      }, 0);
      uploadCleanupRef.current = { id: uploadId, timer: cleanupTimer };
    };
  }, [beginUpload, editor, uploadId]);

  const queueUpload = useCallback(
    (file: File) => {
      const position = getPos();
      if (!editor.isEditable || typeof position !== "number" || activeUploadRef.current) return;
      const validationError = validateMediaFile(file, kind);
      const id = queueMediaUpload(editor, file, kind);
      if (validationError) {
        failMediaUpload(editor, id, validationError);
        toast.warning(validationError);
      }
      if (kind === "audio" && src) {
        editor.view.dispatch(
          editor.state.tr.setNodeAttribute(position, "uploadId", id).setMeta("addToHistory", false)
        );
      } else {
        updateAttributes({
          ...(!src && { fileName: file.name, fileSize: file.size, mimeType: file.type }),
          uploadId: id,
        });
      }
      // A file chooser leaves its atom selected. Put the caret in the next text
      // block so typing during replacement cannot overwrite the pending file.
      const { selection, doc } = editor.state;
      if (src && selection instanceof NodeSelection && selection.from === position) {
        const caret =
          TextSelection.findFrom(doc.resolve(selection.to), 1, true) ??
          TextSelection.findFrom(doc.resolve(selection.from), -1, true);
        if (caret) editor.view.dispatch(editor.state.tr.setSelection(caret));
        if (kind === "audio") editor.view.focus();
      }
      refreshUpload();
    },
    [editor, getPos, kind, src, refreshUpload, updateAttributes]
  );

  const handleSelect = useCallback(
    (files: FileList) => {
      const file = files.item(0);
      if (file) queueUpload(file);
    },
    [queueUpload]
  );

  const handleDrop = useCallback(
    async (event: DropEvent) => {
      const fileItem = event.items.find((item) => item.kind === "file");
      if (fileItem?.kind === "file") queueUpload(await fileItem.getFile());
    },
    [queueUpload]
  );

  const pendingUpload = uploadId ? getMediaUpload(editor, uploadId) : null;
  const isUploading = pendingUpload?.status === "uploading";
  const isFailed = pendingUpload?.status === "failed";

  const showUpload = editor.isEditable && (!src || pendingUpload);
  const acceptedTypes = kind === "audio" ? [...ACCEPTED_AUDIO_TYPES].join(",") : undefined;

  if (!src && !editor.isEditable) {
    return (
      <NodeViewWrapper contentEditable={false}>
        <Surface
          variant="secondary"
          className="flex min-h-24 items-center justify-center rounded-2xl px-4"
        >
          <Typography color="muted" type="body-sm">
            {t(kind === "audio" ? "audioUnavailable" : "attachmentUnavailable")}
          </Typography>
        </Surface>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      contentEditable={false}
      data-drag-handle={kind === "attachment" ? "" : undefined}
      onClick={(event: React.MouseEvent<HTMLElement>) => {
        if (
          !src ||
          showUpload ||
          !editor.isEditable ||
          !(event.target instanceof Element) ||
          event.target.closest("a, audio, button, input, [data-audio-controls]")
        )
          return;
        const pos = getPos();
        if (typeof pos === "number") {
          editor.commands.setNodeSelection(pos);
          editor.view.focus();
        }
      }}
    >
      {src && editor.isEditable && !showUpload ? (
        <input
          type="file"
          hidden
          data-replace-media
          accept={acceptedTypes}
          onChange={(event) => {
            const file = event.currentTarget.files?.item(0);
            event.currentTarget.value = "";
            if (file && editor.isEditable) queueUpload(file);
          }}
        />
      ) : null}
      {src && kind === "audio" ? (
        <AudioPlayerBlock
          key={src}
          attributes={node.attrs}
          canSelect={editor.isEditable && !showUpload}
          src={src}
        />
      ) : src && !showUpload ? (
        <ItemCard variant="secondary" className="w-full">
          <ItemCard.Icon>
            <Icon aria-hidden="true" icon={paperclipIcon} />
          </ItemCard.Icon>
          <ItemCard.Content>
            <ItemCard.Title>{fileName || t("attachment")}</ItemCard.Title>
            {fileSize > 0 ? (
              <ItemCard.Description>{formatFileSize(fileSize)}</ItemCard.Description>
            ) : (
              <ItemCard.Description>{t("downloadable")}</ItemCard.Description>
            )}
          </ItemCard.Content>
          <ItemCard.Action>
            <Link
              className="text-sm font-medium"
              download={fileName || true}
              href={src}
              rel="noopener noreferrer"
              target="_blank"
            >
              {t("download")}
            </Link>
          </ItemCard.Action>
        </ItemCard>
      ) : null}
      {showUpload ? (
        <DropZone className="w-full">
          {!pendingUpload && (
            <DropZone.Area isDisabled={isUploading} onDrop={handleDrop}>
              <DropZone.Icon>
                <Icon aria-hidden="true" icon={kind === "audio" ? musicNoteIcon : paperclipIcon} />
              </DropZone.Icon>
              <DropZone.Label>{t(kind === "audio" ? "addAudio" : "addAttachment")}</DropZone.Label>
              <DropZone.Description>
                {t(kind === "audio" ? "audioTypes" : "attachmentTypes")}
              </DropZone.Description>
              <DropZone.Trigger isDisabled={isUploading}>{t("select")}</DropZone.Trigger>
            </DropZone.Area>
          )}
          <DropZone.Input accept={acceptedTypes} disabled={isUploading} onSelect={handleSelect} />
          {pendingUpload && (
            <DropZone.FileList>
              <DropZone.FileItem
                status={pendingUpload.status === "pending" ? "uploading" : pendingUpload.status}
              >
                <DropZone.FileFormatIcon format={getFileExtension(pendingUpload.file.name)} />
                <DropZone.FileInfo>
                  <DropZone.FileName>{pendingUpload.file.name}</DropZone.FileName>
                  <DropZone.FileMeta>
                    {formatFileSize(pendingUpload.file.size)} ·{" "}
                    {pendingUpload.error ?? t("uploading")}
                  </DropZone.FileMeta>
                  {isUploading && (
                    <DropZone.FileProgress
                      aria-label={t("progress", { name: pendingUpload.file.name })}
                      isIndeterminate
                    >
                      <DropZone.FileProgressTrack>
                        <DropZone.FileProgressFill />
                      </DropZone.FileProgressTrack>
                    </DropZone.FileProgress>
                  )}
                </DropZone.FileInfo>
                {isFailed && (
                  <DropZone.FileRetryTrigger
                    aria-label={t("retry", { name: pendingUpload.file.name })}
                    onPress={() => void beginUpload(uploadId!, true)}
                  />
                )}
                <DropZone.FileRemoveTrigger
                  aria-label={t("remove", { name: pendingUpload.file.name })}
                  onPress={() => cancelUpload(uploadId!, true)}
                />
              </DropZone.FileItem>
            </DropZone.FileList>
          )}
        </DropZone>
      ) : null}
    </NodeViewWrapper>
  );
}
