import type { Editor } from "@tiptap/core";
import { useCallback, useId, useLayoutEffect, useRef } from "react";

export const suggestionMenuStyle = {
  top: "var(--suggestion-anchor)",
  translate: "0 var(--suggestion-shift,0%)",
  maxHeight: "var(--suggestion-height,22rem)",
};

export function useSuggestionList(editor: Editor, caretPosition: number, hasItems: boolean) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);

  // HeroUI positions below the caret. A tall list also needs room above it when
  // writing near the bottom of a modal or when a phone keyboard opens.
  useLayoutEffect(() => {
    const popup = root.current?.closest<HTMLElement>(
      '[data-slot="rich-text-editor-suggestion-menu"]'
    );
    if (!popup) return;
    const viewport = window.visualViewport;
    function place() {
      if (!popup || editor.isDestroyed) return;
      const caret = editor.view.coordsAtPos(Math.min(caretPosition, editor.state.doc.content.size));
      const top = (viewport?.offsetTop ?? 0) + 8;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 16;
      const above = caret.top - top - 6;
      const below = bottom - caret.bottom - 6;
      const flip = below < 352 && above > below;
      popup.style.setProperty(
        "--suggestion-anchor",
        `${flip ? caret.top - 6 : caret.bottom + 6}px`
      );
      popup.style.setProperty("--suggestion-shift", flip ? "-100%" : "0%");
      popup.style.setProperty(
        "--suggestion-height",
        `${Math.max(0, Math.min(352, flip ? above : below))}px`
      );
    }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [editor, caretPosition]);

  useLayoutEffect(() => {
    if (!hasItems) return;
    const input = editor.view.dom;
    input.setAttribute("aria-controls", listId);
    input.setAttribute("aria-autocomplete", "list");
    return () => {
      if (input.getAttribute("aria-controls") !== listId) return;
      input.removeAttribute("aria-controls");
      input.removeAttribute("aria-autocomplete");
    };
  }, [editor, hasItems, listId]);

  const highlight = useCallback(
    (row: HTMLElement | null) => {
      if (!row) return;
      const input = editor.view.dom;
      row.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", row.id);
      const container = scroll.current;
      if (container) {
        const bounds = container.getBoundingClientRect();
        const option = row.getBoundingClientRect();
        if (option.bottom > bounds.bottom) container.scrollTop += option.bottom - bounds.bottom;
        else if (option.top < bounds.top) container.scrollTop -= bounds.top - option.top;
      }
      return () => {
        row.removeAttribute("aria-selected");
        if (input.getAttribute("aria-activedescendant") === row.id)
          input.removeAttribute("aria-activedescendant");
      };
    },
    [editor]
  );

  return { listId, root, scroll, highlight };
}
