import type {
  RichTextEditorSuggestionItem,
  RichTextEditorSuggestionItemsProps,
  RichTextEditorSuggestionMenuRenderProps,
} from "@heroui-pro/react/rich-text-editor";
import { ListBox, Label } from "@heroui/react";
import { PluginKey } from "@tiptap/pm/state";
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { postApi } from "@/lib/features/post";
import { useAppDispatch } from "@/lib/hooks";
import { SuggestionItem } from "./suggestion-item";
import { useSuggestionList } from "./use-suggestion-list";
import { normalizeLinkUrl } from "../utils/link-utils";

export const linkKey = new PluginKey<{ active: boolean }>("articleLinks");
type Item = RichTextEditorSuggestionItem & { id: string; kind: "section" | "article" };
function link(title: string, href: string, kind: Item["kind"]): Item {
  return {
    id: href,
    title,
    kind,
    command: ({ editor, range, query }) => {
      if (
        editor.isDestroyed ||
        !editor.isEditable ||
        editor.view.composing ||
        !normalizeLinkUrl(href) ||
        !editor.state.selection.empty ||
        editor.state.selection.head !== range.to ||
        editor.state.doc.textBetween(range.from, range.to) !== "[[" + query
      )
        return;
      editor
        .chain()
        .focus()
        .insertContentAt(range, {
          type: "text",
          text: title,
          marks: [{ type: "link", attrs: { href, target: null } }],
        })
        .unsetMark("link")
        .run();
    },
  };
}

export function useArticleLinks() {
  const dispatch = useAppDispatch();
  return useCallback(
    async ({ editor, query }: RichTextEditorSuggestionItemsProps) => {
      const keyword = query.trim();
      if (keyword) {
        const { doc, selection } = editor.state;
        await new Promise((resolve) => setTimeout(resolve, 160));
        if (
          editor.isDestroyed ||
          editor.view.composing ||
          editor.state.doc !== doc ||
          !editor.state.selection.eq(selection) ||
          !linkKey.getState(editor.state)?.active
        )
          return [];
      }
      const local: Item[] = [];
      editor.state.doc.descendants((node) => {
        if (
          local.length < 8 &&
          node.type.name === "heading" &&
          node.attrs.id &&
          node.textContent &&
          !node.textContent.includes("[[") &&
          node.textContent.toLowerCase().includes(keyword.toLowerCase())
        ) {
          local.push(link(node.textContent, "#" + node.attrs.id, "section"));
        }
      });
      const results = local;
      if (!keyword || keyword.length > 100 || keyword.includes("]")) return results;
      try {
        const posts = await dispatch(
          postApi.endpoints.searchPublicPosts.initiate({ keyword, size: 8 }, { subscribe: false })
        ).unwrap();
        for (const post of posts.list) {
          if (post.title && post.slug)
            results.push(link(post.title, "/single/" + encodeURIComponent(post.slug), "article"));
        }
      } catch {
        /* Local headings remain usable offline. */
      }
      return results;
    },
    [dispatch]
  );
}

export function LinkResults({
  editor,
  items,
  range,
  query,
  selectedIndex,
  setSelectedIndex,
  selectItem,
}: RichTextEditorSuggestionMenuRenderProps<Item>) {
  const t = useTranslations("EditorDraft.writing");
  const { root, scroll, highlight, listId } = useSuggestionList(editor, range.to, !!items.length);
  return (
    <div ref={root} className="flex min-h-0 flex-col">
      {items.length ? (
        <div ref={scroll} className="min-h-0 overflow-y-auto overscroll-contain">
          <ListBox
            id={listId}
            aria-label={t("links")}
            selectionMode="none"
            onAction={(id) => {
              const item = items.find((x) => x.id === id);
              if (item) selectItem(item);
            }}
          >
            {items.map((item, i) => (
              <SuggestionItem
                key={item.id}
                id={item.id}
                textValue={item.title}
                active={i === selectedIndex}
                ref={i === selectedIndex ? highlight : undefined}
                onHighlight={() => setSelectedIndex(i)}
              >
                <Label className="min-w-0 flex-1 truncate">{item.title}</Label>
                <span className="text-muted text-xs">{t(item.kind)}</span>
              </SuggestionItem>
            ))}
          </ListBox>
        </div>
      ) : (
        <p className="text-muted p-3 text-sm" role="status">
          {t(query ? "noResults" : "noLink")}
        </p>
      )}
    </div>
  );
}
