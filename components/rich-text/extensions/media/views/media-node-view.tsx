"use client";

import musicNoteIcon from "@iconify-icons/gravity-ui/music-note";
import paperclipIcon from "@iconify-icons/gravity-ui/paperclip";
import { useTranslations } from "next-intl";
import { Link, Surface, Typography, toast } from "@heroui/react";
import { DropZone, ItemCard } from "@heroui-pro/react";
import { Icon } from "@iconify/react";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import type { DropZoneProps } from "react-aria-components";
import { useCallback, useEffect, useRef, useState } from "react";

import { useUploadFileMutation } from "@/lib/features/file";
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
  const src = typeof node.attrs.src === "string" ? node.attrs.src : "";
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
      if (removeEmptyNode && !src) deleteNode();
      else updateAttributes({ uploadId: null });
    },
    [deleteNode, editor, src, updateAttributes]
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
      const activeUpload = { abort: request.abort, id };
      activeUploadRef.current = activeUpload;
      registerMediaUploadAbort(editor, id, request.abort);
      refreshUpload();

      try {
        const response = await request.unwrap();
        if (activeUploadRef.current !== activeUpload) return;

        clearMediaUpload(editor, id);
        activeUploadRef.current = null;
        updateAttributes({
          fileName: response.originalName || queuedUpload.file.name,
          fileSize: response.fileSize,
          mimeType: response.fileType,
          src: response.fileUrl,
          uploadId: null,
        });
      } catch {
        if (activeUploadRef.current !== activeUpload) return;
        failMediaUpload(editor, id, t("failure"));
        refreshUpload();
      } finally {
        if (activeUploadRef.current === activeUpload) activeUploadRef.current = null;
      }
    },
    [editor, refreshUpload, updateAttributes, uploadFile, t]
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
      const validationError = validateMediaFile(file, kind);
      const id = queueMediaUpload(editor, file, kind);
      if (validationError) {
        failMediaUpload(editor, id, validationError);
        toast.warning(validationError);
      }
      updateAttributes({
        ...(!src && { fileName: file.name, fileSize: file.size, mimeType: file.type }),
        uploadId: id,
      });
      // A file chooser leaves its atom selected. Put the caret in the next text
      // block so typing during replacement cannot overwrite the pending file.
      const { selection, doc } = editor.state;
      if (src && selection instanceof NodeSelection && selection.from === getPos()) {
        const caret =
          TextSelection.findFrom(doc.resolve(selection.to), 1, true) ??
          TextSelection.findFrom(doc.resolve(selection.from), -1, true);
        if (caret) editor.view.dispatch(editor.state.tr.setSelection(caret));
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

  if (!src || (editor.isEditable && pendingUpload)) {
    const isDisabled = !editor.isEditable || isUploading;
    const acceptedTypes = kind === "audio" ? [...ACCEPTED_AUDIO_TYPES].join(",") : undefined;

    if (!editor.isEditable && !pendingUpload) {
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
      <NodeViewWrapper contentEditable={false}>
        <DropZone className="w-full">
          {!pendingUpload && (
            <DropZone.Area isDisabled={isDisabled} onDrop={handleDrop}>
              <DropZone.Icon>
                <Icon aria-hidden="true" icon={kind === "audio" ? musicNoteIcon : paperclipIcon} />
              </DropZone.Icon>
              <DropZone.Label>{t(kind === "audio" ? "addAudio" : "addAttachment")}</DropZone.Label>
              <DropZone.Description>
                {t(kind === "audio" ? "audioTypes" : "attachmentTypes")}
              </DropZone.Description>
              <DropZone.Trigger isDisabled={isDisabled}>{t("select")}</DropZone.Trigger>
            </DropZone.Area>
          )}
          <DropZone.Input accept={acceptedTypes} disabled={isDisabled} onSelect={handleSelect} />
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
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      contentEditable={false}
      data-drag-handle
      onClick={(event: React.MouseEvent<HTMLElement>) => {
        if (
          !editor.isEditable ||
          !(event.target instanceof Element) ||
          event.target.closest("a, audio, button, input")
        )
          return;
        const pos = getPos();
        if (typeof pos === "number") {
          editor.commands.setNodeSelection(pos);
          editor.view.focus();
        }
      }}
    >
      <input
        type="file"
        hidden
        data-replace-media
        accept={kind === "audio" ? [...ACCEPTED_AUDIO_TYPES].join(",") : undefined}
        onChange={(event) => {
          const file = event.currentTarget.files?.item(0);
          event.currentTarget.value = "";
          if (file && editor.isEditable) queueUpload(file);
        }}
      />
      {kind === "audio" ? (
        <div className="flex w-full flex-col gap-2">
          <ItemCard variant="secondary" className="w-full">
            <ItemCard.Icon>
              <Icon aria-hidden="true" icon={musicNoteIcon} />
            </ItemCard.Icon>
            <ItemCard.Content>
              <ItemCard.Title>{fileName || t("audio")}</ItemCard.Title>
              {fileSize > 0 ? (
                <ItemCard.Description>{formatFileSize(fileSize)}</ItemCard.Description>
              ) : null}
            </ItemCard.Content>
          </ItemCard>
          <Surface variant="secondary" className="rounded-2xl p-3">
            <audio className="w-full" controls preload="metadata" src={src}>
              <track kind="captions" />
            </audio>
          </Surface>
        </div>
      ) : (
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
      )}
    </NodeViewWrapper>
  );
}
