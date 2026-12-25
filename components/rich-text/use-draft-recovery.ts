import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import { useAppSelector } from "@/lib/hooks";
import { selectCurrentUser } from "@/lib/features/auth";
import {
  recoveryDocument,
  forgetRecovery,
  readRecovery,
  writeRecovery,
  type Recovery,
} from "./utils/recovery";
import type { DraftPostData } from "./utils/editor-draft";
import { hasPendingMediaUploads } from "./utils/document-normalizer";

export function useDraftRecovery(
  article: string,
  enabled: boolean,
  editor: Editor | null,
  data: React.RefObject<DraftPostData>,
  revision: React.RefObject<string | null>
) {
  const user = useAppSelector(selectCurrentUser);
  const owner = enabled && user ? JSON.stringify([user, article]) : null;
  const [records, setRecords] = useState<Recovery[] | null>(null);
  const [stored, setStored] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const recovered = useRef<Recovery | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    if (!owner) return;
    let active = true;
    void readRecovery(owner).then((items) => {
      if (active) setRecords(items);
    });
    return () => {
      active = false;
    };
  }, [owner]);

  const backup = useDebouncedCallback(
    async () => {
      if (!owner || !editor || editor.isDestroyed || !pending.current) return;
      const sequence = generation.current;
      const snapshot = editor.getJSON();
      const content = hasPendingMediaUploads(snapshot) ? recoveryDocument(snapshot) : snapshot;
      const metadata = { ...data.current };
      delete metadata.content;
      const ok = await writeRecovery({
        owner,
        id,
        revision: revision.current,
        postData: metadata,
        content,
        savedAt: Date.now(),
      });
      if (sequence === generation.current) {
        setStored(ok);
        if (ok && recovered.current) {
          void forgetRecovery(recovered.current.id, recovered.current);
          recovered.current = null;
        }
      }
    },
    220,
    { maxWait: 1200 }
  );
  const changed = () => {
    if (!owner) return;
    generation.current++;
    pending.current = true;
    setStored(false);
    backup();
  };
  const clear = useCallback(() => {
    generation.current++;
    pending.current = false;
    backup.cancel();
    setStored(false);
    if (owner) void forgetRecovery(id);
    if (recovered.current) {
      void forgetRecovery(recovered.current.id, recovered.current);
      recovered.current = null;
    }
  }, [backup, id, owner]);
  useEffect(() => {
    const flush = () => {
      void backup.flush();
    };
    const hidden = () => {
      if (document.hidden) flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }, [backup]);
  return {
    records: owner ? records : [],
    loading: Boolean(owner && !records),
    stored,
    changed,
    clear,
    take(record: Recovery) {
      recovered.current = record;
      setRecords([]);
    },
    dismiss(record: Recovery) {
      void forgetRecovery(record.id, record);
      setRecords((items) => items?.filter((item) => item.id !== record.id) ?? []);
    },
  };
}
