import type { Editor } from "@tiptap/core";
import { useEffect, useState } from "react";

export function useWritingModes(editor: Editor | null) {
  const [focus, setFocus] = useState(false);
  const [center, setCenter] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!editor || editor.isDestroyed || !focus) return;
    const dom = editor.view.dom;
    let timer: number;
    const reveal = () => {
      clearTimeout(timer);
      setTyping(false);
    };
    const hide = () => {
      clearTimeout(timer);
      setTyping(true);
      timer = window.setTimeout(reveal, 1700);
    };
    dom.addEventListener("beforeinput", hide);
    dom.addEventListener("input", hide);
    dom.addEventListener("focusout", reveal);
    dom.addEventListener("pointerdown", reveal);
    return () => {
      clearTimeout(timer);
      dom.removeEventListener("beforeinput", hide);
      dom.removeEventListener("input", hide);
      dom.removeEventListener("focusout", reveal);
      dom.removeEventListener("pointerdown", reveal);
    };
  }, [editor, focus]);

  useEffect(() => {
    if (!editor || editor.isDestroyed || !center) return;
    const dom = editor.view.dom;
    const root = dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
    if (!root) return;
    let frame = 0;
    const align = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (
          editor.isDestroyed ||
          editor.view.composing ||
          !editor.view.hasFocus() ||
          !editor.state.selection.empty ||
          !root.clientHeight
        )
          return;
        const caret = editor.view.coordsAtPos(editor.state.selection.head);
        const box = root.getBoundingClientRect();
        const delta = (caret.top + caret.bottom - box.top - box.bottom) / 2;
        if (Math.abs(delta) > 1) root.scrollTop += delta;
      });
    };
    const size = () => {
      root.style.setProperty("--writing-center", root.clientHeight / 2 + "px");
      align();
    };
    const observer = new ResizeObserver(size);
    observer.observe(root);
    size();
    editor.on("selectionUpdate", align);
    editor.on("update", align);
    dom.addEventListener("focus", align);
    dom.addEventListener("compositionend", align);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      editor.off("selectionUpdate", align);
      editor.off("update", align);
      dom.removeEventListener("focus", align);
      dom.removeEventListener("compositionend", align);
      root.style.removeProperty("--writing-center");
    };
  }, [editor, center]);
  return { focus, setFocus, center, setCenter, dim: focus && typing };
}
export type WritingModes = ReturnType<typeof useWritingModes>;
