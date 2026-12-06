"use client";

import { PluginKey } from "@tiptap/pm/state";
import { exitSuggestion } from "@tiptap/suggestion";

import { Description, Label, ListBox, ScrollShadow } from "@heroui/react";
import { EmptyState } from "@heroui-pro/react";
import {
  RichTextEditor,
  useRichTextEditor,
  type RichTextEditorSuggestionItem,
  type RichTextEditorSuggestionMenuRenderProps,
} from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import { useCallback, useEffect } from "react";
import { UserAvatar } from "@/components/user-avatar";
import { userApi, type UserMentionResponse } from "@/lib/features/user";
import { useAppDispatch } from "@/lib/hooks";
import { useInsertItems, type SlashCommandItem } from "./slash-commands";
import { SlashMenuContent } from "./slash-menu-content";
import { suggestionMenuStyle, useSuggestionList } from "./use-suggestion-list";

const suggestionMenuClass =
  "pointer-events-auto flex max-w-[calc(100dvw-1rem)] flex-col bg-[var(--glass-pinned-surface,var(--overlay))] p-0";

const slashPluginKey = new PluginKey<{ active: boolean }>("slash-command-menu");
const mentionPluginKey = new PluginKey<{ active: boolean }>("mention-menu");

interface MentionItem extends RichTextEditorSuggestionItem {
  id: string;
  user: UserMentionResponse;
}

function MentionMenuContent({
  editor,
  range,
  items,
  selectedIndex,
  selectItem,
  setSelectedIndex,
  query,
}: RichTextEditorSuggestionMenuRenderProps<MentionItem>) {
  const t = useTranslations("EditorDraft.mention");
  const { listId, root, scroll, highlight } = useSuggestionList(editor, range.to, items.length > 0);
  const { isError } = userApi.endpoints.searchMentionUsers.useQueryState({
    q: query.trim(),
    limit: 20,
  });

  return (
    <div ref={root} className="flex min-h-0 flex-col">
      {items.length ? (
        <ScrollShadow
          ref={scroll}
          hideScrollBar
          className="min-h-0 overflow-y-auto overscroll-contain p-1"
        >
          <ListBox
            id={listId}
            aria-label={t("label")}
            selectionMode="none"
            onAction={(key) => {
              const item = items.find((candidate) => candidate.id === key);
              if (item) selectItem(item);
            }}
          >
            {items.map((item, index) => {
              const active = index === selectedIndex;
              return (
                <ListBox.Item
                  key={item.id}
                  ref={active ? highlight : undefined}
                  id={item.id}
                  textValue={item.title}
                  data-active={active || undefined}
                  className={`gap-3 px-2.5 pointer-coarse:min-h-11 ${active ? "bg-default" : "data-[hovered=true]:bg-transparent"}`}
                  onPointerMove={(event) => {
                    if (event.pointerType === "mouse" && !active) setSelectedIndex(index);
                  }}
                >
                  <span aria-hidden="true" className="shrink-0">
                    <UserAvatar name={item.title} avatar={item.user.avatar} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <Label className="truncate">{item.user.nickname || item.title}</Label>
                    {item.user.nickname && item.user.nickname !== item.title && (
                      <Description className="truncate">@{item.title}</Description>
                    )}
                  </span>
                </ListBox.Item>
              );
            })}
          </ListBox>
        </ScrollShadow>
      ) : (
        <EmptyState size="sm" className="px-4 py-4" role="status">
          <EmptyState.Header>
            <EmptyState.Title>{t(isError ? "unavailable" : "empty")}</EmptyState.Title>
            <EmptyState.Description>{t(isError ? "tryLater" : "hint")}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      )}
    </div>
  );
}

function toMentionItem(user: UserMentionResponse): MentionItem {
  return {
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .insertContentAt(range, [
          {
            type: "mention",
            attrs: { id: String(user.id), label: user.username },
          },
          { type: "text", text: " " },
        ])
        .run();
    },
    id: String(user.id),
    keywords: [user.username, user.nickname || ""],
    title: user.username,
    user,
  };
}

export function SuggestionToolbar() {
  const getSlashItems = useInsertItems();
  const dispatch = useAppDispatch();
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

  const loadMentionItems = useCallback(
    async ({ query }: { query: string }) => {
      try {
        const users = await dispatch(
          userApi.endpoints.searchMentionUsers.initiate(
            { q: query.trim(), limit: 20 },
            { subscribe: false }
          )
        ).unwrap();
        return users.map(toMentionItem);
      } catch {
        return [];
      }
    },
    [dispatch]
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
      <RichTextEditor.SuggestionMenu<MentionItem>
        ref={attachSuggestionMenu}
        onKeyDownCapture={dismissSuggestion}
        char="@"
        className={`${suggestionMenuClass} w-64 min-w-0`}
        style={suggestionMenuStyle}
        items={loadMentionItems}
        pluginKey={mentionPluginKey}
      >
        {(props) => <MentionMenuContent {...props} />}
      </RichTextEditor.SuggestionMenu>
    </>
  );
}
