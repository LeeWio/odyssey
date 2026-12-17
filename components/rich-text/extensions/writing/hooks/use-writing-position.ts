import { useEffect } from "react";
import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { useAppSelector } from "@/lib/hooks";
import { selectCurrentUser } from "@/lib/features/auth";

function fingerprint(doc: PMNode) {
  let hash = 0;
  doc.descendants((node) => {
    const part = node.text ?? node.type.name;
    for (let i = 0; i < part.length; i++) hash = (Math.imul(hash, 31) + part.charCodeAt(i)) | 0;
  });
  return doc.content.size + "-" + hash;
}

// Restore only after the server draft or initial post has finished loading.
export function useWritingPosition(editor: Editor | null, article: string, ready: boolean) {
  const user = useAppSelector(selectCurrentUser);
  useEffect(() => {
    if (!ready || !editor || editor.isDestroyed) return;
    const root = editor.view.dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
    if (!root) return;
    const key = JSON.stringify(["odyssey:position:1", user, article]);
    let doc = editor.state.doc;
    let stamp = fingerprint(doc);
    let timer: number | undefined;
    let top = root.scrollTop;
    let pos = editor.state.selection.head;
    let frame = 0;
    try {
      const prior = JSON.parse(localStorage.getItem(key) ?? "null");
      if (
        prior?.stamp === stamp &&
        Number.isInteger(prior.pos) &&
        prior.pos >= 0 &&
        prior.pos <= doc.content.size &&
        Number.isFinite(prior.top)
      ) {
        pos = prior.pos;
        top = prior.top;
        const point = doc.resolve(pos);
        if (point.parent.inlineContent)
          editor.view.dispatch(
            editor.state.tr
              .setSelection(TextSelection.create(doc, pos))
              .setMeta("addToHistory", false)
          );
        const restore = () => {
          if (
            editor.isDestroyed ||
            editor.state.doc !== doc ||
            editor.state.selection.head !== prior.pos
          )
            return;
          root.scrollTop = prior.top;
        };
        restore();
        frame = requestAnimationFrame(restore);
      }
    } catch {
      /* Storage can be unavailable in private browsing. */
    }
    const save = () => {
      clearTimeout(timer);
      if (doc !== editor.state.doc) {
        doc = editor.state.doc;
        stamp = fingerprint(doc);
      }
      try {
        localStorage.setItem(key, JSON.stringify({ pos, top, stamp }));
      } catch {
        /* Editing stays available. */
      }
    };
    const track = () => {
      if (editor.isDestroyed || !root.clientHeight) return;
      pos = editor.state.selection.head;
      top = root.scrollTop;
      clearTimeout(timer);
      timer = window.setTimeout(save, 450);
    };
    editor.on("selectionUpdate", track);
    editor.on("update", track);
    root.addEventListener("scroll", track, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(frame);
      editor.off("selectionUpdate", track);
      editor.off("update", track);
      root.removeEventListener("scroll", track);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [article, editor, ready, user]);
}
