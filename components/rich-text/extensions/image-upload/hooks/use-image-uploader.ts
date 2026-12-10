"use client";

import { toast } from "@heroui/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useUploadFileMutation } from "@/lib/features/file";
import { validateMediaFile } from "../../media/storage/media-upload";

export function useImageUploader({ onUpload }: { onUpload: (url: string) => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [uploadFile] = useUploadFileMutation();
  const requestRef = useRef<ReturnType<typeof uploadFile> | null>(null);

  const upload = useCallback(
    async (file: File) => {
      if (requestRef.current) return;

      const validationError = validateMediaFile(file, "image");
      if (validationError) {
        toast.warning(validationError);
        setError(validationError);
        setActiveFile(file);
        return;
      }

      setError(null);
      setActiveFile(file);
      setLoading(true);

      const request = uploadFile(file);
      requestRef.current = request;

      try {
        const response = await request.unwrap();
        if (requestRef.current === request) onUpload(response.fileUrl);
      } catch {
        if (requestRef.current !== request) return;
        const message = "Upload failed. Try again.";
        setError(message);
        toast.danger(message);
      } finally {
        if (requestRef.current === request) {
          requestRef.current = null;
          setLoading(false);
        }
      }
    },
    [onUpload, uploadFile]
  );

  const retry = useCallback(() => {
    if (activeFile) void upload(activeFile);
  }, [activeFile, upload]);

  const clear = useCallback(() => {
    const request = requestRef.current;
    requestRef.current = null;
    request?.abort();
    setActiveFile(null);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      const request = requestRef.current;
      requestRef.current = null;
      request?.abort();
    };
  }, []);

  return { activeFile, clear, error, loading, retry, upload };
}

export function useAutoUploadPendingFile({
  file,
  upload,
}: {
  file: File | null;
  upload: (file: File) => Promise<void> | void;
}) {
  const startedRef = useRef(false);

  useEffect(() => {
    if (!file || startedRef.current) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      startedRef.current = true;
      void upload(file);
    });
    return () => {
      cancelled = true;
    };
  }, [file, upload]);
}
