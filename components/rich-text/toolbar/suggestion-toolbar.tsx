"use client";

import { PluginKey } from "@tiptap/pm/state";
import { exitSuggestion } from "@tiptap/suggestion";

import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useCallback, useEffect } from "react";
import {
  MentionSuggestionMenu,
  mentionPluginKey,
} from "../extensions/mention/menu/mention-suggestion-menu";
import { linkKey, LinkResults, useArticleLinks } from "./article-links";
import { useInsertItems, type SlashCommandItem } from "./slash-commands";
import { SlashMenuContent } from "./slash-menu-content";
import { suggestionMenuStyle } from "./use-suggestion-list";

const suggestionMenuClass = "pointer-events-auto max-w-[calc(100dvw-1rem)]";

const slashPluginKey = new PluginKey<{ active: boolean }>("slash-command-menu");

export function SuggestionToolbar() {
  const getLinks = useArticleLinks();
  const getSlashItems = useInsertItems();
  const { editor } = useRichTextEditor();
  const dismissSuggestion = useCallback(
    (event: Pick<KeyboardEvent, "key" | "preventDefault" | "stopPropagation">) => {
      if (!editor || editor.view.composing || event.key !== "Escape") return;
      const key = [slashPluginKey, mentionPluginKey, linkKey].find(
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
      <RichTextEditor.SuggestionMenu
        ref={attachSuggestionMenu}
        onKeyDownCapture={dismissSuggestion}
        char="[["
        allowedPrefixes={null}
        allowSpaces
        shouldShow={({ query }) => query.length <= 100 && !query.includes("]")}
        allow={({ state }) =>
          !state.selection.$from.parent.type.spec.code &&
          !state.selection.$from.marks().some((m) => m.type.spec.code)
        }
        className={suggestionMenuClass + " w-72"}
        style={suggestionMenuStyle}
        items={getLinks}
        pluginKey={linkKey}
      >
        {(props) => <LinkResults {...props} />}
      </RichTextEditor.SuggestionMenu>
      <MentionSuggestionMenu
        menuRef={attachSuggestionMenu}
        onKeyDownCapture={dismissSuggestion}
        className={suggestionMenuClass}
      />
    </>
  );
}
