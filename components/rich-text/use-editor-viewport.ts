"use client";

import type { Editor } from "@tiptap/react";
import { useEffect } from "react";

export function useEditorViewport(editor: Editor | null, compact: boolean | undefined) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!compact || !editor || editor.isDestroyed || !viewport) return;
    const scroller = editor.view.dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
    const backdrop = scroller?.closest<HTMLElement>('[data-slot="modal-backdrop"]');
    if (!scroller || !backdrop) return;

    // Safari pans the visual viewport as the keyboard opens. HeroUI tracks its height.
    const alignBackdrop = () => {
      const top = viewport.scale === 1 ? viewport.offsetTop : 0;
      backdrop.style.setProperty("--editor-viewport-top", `${top}px`);
    };
    alignBackdrop();
    viewport.addEventListener("resize", alignBackdrop);
    viewport.addEventListener("scroll", alignBackdrop);

    let followCaret = false;
    const releaseCaret = () => {
      followCaret = false;
    };
    const revealCaret = () => {
      if (!followCaret || editor.isDestroyed || !editor.view.hasFocus()) return;
      const caret = editor.view.coordsAtPos(editor.state.selection.head);
      const bounds = scroller.getBoundingClientRect();
      if (caret.bottom > bounds.bottom - 16)
        scroller.scrollTop += caret.bottom - bounds.bottom + 16;
      else if (caret.top < bounds.top + 16) scroller.scrollTop += caret.top - bounds.top - 16;
    };
    let previousHeight = scroller.clientHeight;
    const observer = new ResizeObserver(() => {
      const height = scroller.clientHeight;
      followCaret =
        height > 0 && height < previousHeight && viewport.scale === 1 && editor.view.hasFocus();
      previousHeight = height;
      revealCaret();
    });
    // The browser may continue scrolling the entire editable element after the resize.
    // Keep the insertion point visible until the writer takes control again.
    const events = new AbortController();
    const options = { passive: true, signal: events.signal };
    scroller.addEventListener("scroll", revealCaret, options);
    for (const event of ["pointerdown", "wheel", "keydown", "focusout", "beforeinput"]) {
      backdrop.addEventListener(event, releaseCaret, { ...options, capture: true });
    }
    observer.observe(scroller);
    return () => {
      events.abort();
      observer.disconnect();
      viewport.removeEventListener("resize", alignBackdrop);
      viewport.removeEventListener("scroll", alignBackdrop);
      backdrop.style.removeProperty("--editor-viewport-top");
    };
  }, [compact, editor]);
}
