import type { JSONContent } from "@tiptap/core";
import { sanitizePostData, type DraftPostData } from "./editor-draft";
import { parseJSONContent } from "./document-normalizer";

export interface Recovery {
  id: string;
  owner: string;
  revision: string | null;
  postData: DraftPostData;
  content: JSONContent;
  savedAt: number;
}

// Each open editor owns one record. A successful save in another tab must
// never remove this editor's unsynced work.
let database: Promise<IDBDatabase> | undefined;
function open() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("odyssey-writing", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("recovery", { keyPath: "id" }).createIndex("owner", "owner");
    };
    request.onblocked = () => reject(new Error("Storage blocked"));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
  }));
}

async function access<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction("recovery", mode);
    const req = action(tx.objectStore("recovery"));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
export async function readRecovery(owner: string) {
  try {
    const all: Recovery[] = await access("readonly", (s) => s.index("owner").getAll(owner));
    return all
      .filter(
        (item) =>
          item.owner === owner && Number.isFinite(item.savedAt) && typeof item.id === "string"
      )
      .sort((a, b) => b.savedAt - a.savedAt)
      .flatMap((item) => {
        const content = parseJSONContent(item.content),
          postData = sanitizePostData(item.postData);
        return content && postData ? [{ ...item, content, postData }] : [];
      });
  } catch {
    return [];
  }
}
export async function writeRecovery(record: Recovery) {
  try {
    await access("readwrite", (s) => s.put(record));
    return true;
  } catch {
    return false;
  }
}
// A second tab can have updated its own backup since the prompt opened.
// Compare and delete inside one transaction so a stale prompt cannot erase it.
export async function forgetRecovery(id: string, expected?: Recovery) {
  try {
    if (!expected) {
      await access("readwrite", (s) => s.delete(id));
      return;
    }
    await access("readwrite", (store) => {
      const req = store.get(id);
      req.onsuccess = () => {
        const item: Recovery | undefined = req.result;
        if (item?.owner === expected.owner && item.savedAt === expected.savedAt) store.delete(id);
      };
      return req;
    });
  } catch {
    /* Leave the backup intact when storage is unavailable. */
  }
}

// Preserve prose around unfinished uploads without persisting file handles,
// object URLs or upload IDs. The restored media must be selected again.
export function recoveryDocument(node: JSONContent): JSONContent {
  if (node.type === "imageUpload") return { type: "imageUpload" };
  if (node.attrs?.uploadId) {
    const attrs = { ...node.attrs };
    delete attrs.uploadId;
    if (typeof attrs.src === "string" && /^(blob|data):/i.test(attrs.src)) delete attrs.src;
    return { ...node, attrs };
  }
  if (node.content) return { ...node, content: node.content.map(recoveryDocument) };
  return node;
}
