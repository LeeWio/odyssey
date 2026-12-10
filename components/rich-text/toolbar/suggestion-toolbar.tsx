"use client";

import { PluginKey } from "@tiptap/pm/state";
import { exitSuggestion } from "@tiptap/suggestion";

import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useCallback, useEffect } from "react";
import {
  MentionSuggestionMenu,
  mentionPluginKey,
} from "../extensions/mention/menu/mention-suggestion-menu";
import { useInsertItems, type SlashCommandItem } from "./slash-commands";
import { SlashMenuContent } from "./slash-menu-content";
import { suggestionMenuStyle } from "./use-suggestion-list";

const suggestionMenuClass = "pointer-events-auto max-w-[calc(100dvw-1rem)]";
const mentionMenuClass = `${suggestionMenuClass} flex flex-col bg-[var(--glass-pinned-surface,var(--overlay))] p-0`;

const slashPluginKey = new PluginKey<{ active: boolean }>("slash-command-menu");

export function SuggestionToolbar() {
  const getSlashItems = useInsertItems();
  const { editor } = useRichTextEditor();
  const dismissSuggestion = useCallback(
    (event: Pick<KeyboardEvent, "key" | "preventDefault" | "stopPropagation">) => {
      if (!editor || event.key !== "Escape") return;
      const key = [slashPluginKey, mentionPluginKey].find(
        (candidate) => candidate.getState(editor.state)?.active
      );
      if (!key) return;
      // Dismiss the suggestion before Escape can reach the enclosing modal.
      event.preventDefault();
      event.stopPropagation();
      exitSuggestion(editor.view, key);
      editor.commands.focus();
    },
    [editor]
  );

  useEffect(() => {
    if (!editor) return;
    const element = editor.view.dom;
    element.addEventListener("keydown", dismissSuggestion, true);
    return () => element.removeEventListener("keydown", dismissSuggestion, true);
  }, [editor, dismissSuggestion]);

  const attachSuggestionMenu = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || !editor || editor.isDestroyed) return;
      const container = editor.view.dom.closest<HTMLElement>("[data-slot='modal-container']");
      if (!container) return;

      // HeroUI portals to body; keep suggestions inside the owning modal's focus scope.
      // The top-layer marker also exempts queued body mutations from modal inert handling.
      const portalParent = element.parentNode;
      element.setAttribute("data-react-aria-top-layer", "");
      container.appendChild(element);
      return () => {
        // React removes the portal from its original parent after detaching this ref.
        if (element.parentNode === container) portalParent?.appendChild(element);
      };
    },
    [editor]
  );

  return (
    <>
      <RichTextEditor.SuggestionMenu<SlashCommandItem>
        ref={attachSuggestionMenu}
        onKeyDownCapture={dismissSuggestion}
        char="/"
        className={suggestionMenuClass}
        style={suggestionMenuStyle}
        items={getSlashItems}
        pluginKey={slashPluginKey}
      >
        {(props) => <SlashMenuContent {...props} />}
      </RichTextEditor.SuggestionMenu>
      <MentionSuggestionMenu
        menuRef={attachSuggestionMenu}
        onKeyDownCapture={dismissSuggestion}
        className={mentionMenuClass}
      />
    </>
  );
}
