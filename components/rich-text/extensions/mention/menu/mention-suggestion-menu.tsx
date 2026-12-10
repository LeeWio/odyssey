"use client";

import { Description, Label, ListBox, ScrollShadow } from "@heroui/react";
import { EmptyState } from "@heroui-pro/react";
import {
  RichTextEditor,
  type RichTextEditorSuggestionItem,
  type RichTextEditorSuggestionMenuRenderProps,
} from "@heroui-pro/react/rich-text-editor";
import { PluginKey } from "@tiptap/pm/state";
import { useTranslations } from "next-intl";
import { useCallback, type KeyboardEventHandler, type RefCallback } from "react";
import { UserAvatar } from "@/components/user-avatar";
import { userApi, type UserMentionResponse } from "@/lib/features/user";
import { useAppDispatch } from "@/lib/hooks";
import { suggestionMenuStyle, useSuggestionList } from "../../../toolbar/use-suggestion-list";

export const mentionPluginKey = new PluginKey<{ active: boolean }>("mention-menu");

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

export function MentionSuggestionMenu({
  menuRef,
  onKeyDownCapture,
  className,
}: {
  menuRef: RefCallback<HTMLDivElement>;
  onKeyDownCapture: KeyboardEventHandler<HTMLDivElement>;
  className: string;
}) {
  const dispatch = useAppDispatch();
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
    <RichTextEditor.SuggestionMenu<MentionItem>
      ref={menuRef}
      onKeyDownCapture={onKeyDownCapture}
      char="@"
      className={`${className} w-64 min-w-0`}
      style={suggestionMenuStyle}
      items={loadMentionItems}
      pluginKey={mentionPluginKey}
    >
      {(props) => <MentionMenuContent {...props} />}
    </RichTextEditor.SuggestionMenu>
  );
}
