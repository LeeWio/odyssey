import { Magnifier } from "@/components/icons/gravity";
import { EmptyState } from "@heroui-pro/react";
import type { RichTextEditorSuggestionMenuRenderProps } from "@heroui-pro/react/rich-text-editor";
import { Kbd, Label, ListBox, ScrollShadow, Separator, Tabs } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useSuggestionList } from "./use-suggestion-list";
import { slashGroups, type SlashCommandItem } from "./slash-commands";

export function SlashMenuContent({
  editor,
  items,
  query,
  range,
  selectedIndex,
  selectItem,
  setSelectedIndex,
}: RichTextEditorSuggestionMenuRenderProps<SlashCommandItem>) {
  const t = useTranslations("EditorDraft.slash");
  const selected = items[selectedIndex];
  const hasItems = items.length > 0;
  const { listId, root, scroll, highlight } = useSuggestionList(editor, range.to, hasItems);
  const visibleItems = items.filter((item) => query || item.group === selected?.group);

  const renderOption = (item: SlashCommandItem) => {
    const active = selected?.id === item.id;
    return (
      <ListBox.Item
        key={item.id}
        id={item.id}
        textValue={item.title}
        ref={active ? highlight : undefined}
        data-slash-command-id={item.id}
        render={(props, { isHovered }) => {
          // Tiptap keeps DOM focus in the editor while moving the active option.
          const hovered = active || isHovered || undefined;
          if ("href" in props) return <a {...props} data-hovered={hovered} />;
          return <div {...props} data-hovered={hovered} />;
        }}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" || active) return;
          setSelectedIndex(items.findIndex((candidate) => candidate.id === item.id));
        }}
      >
        <span
          aria-hidden="true"
          className="text-muted grid size-5 shrink-0 place-items-center [&>svg]:size-4"
        >
          {item.icon}
        </span>
        <Label className="min-w-0 flex-1 truncate">{item.title}</Label>
        {active && (
          <Kbd variant="light" aria-hidden="true" className="pointer-coarse:hidden">
            <Kbd.Abbr keyValue="enter" />
          </Kbd>
        )}
      </ListBox.Item>
    );
  };
  return (
    <div ref={root} className="flex min-h-0 flex-col">
      {hasItems ? (
        <>
          <div className="flex min-h-0">
            {!query && (
              <Tabs
                orientation="vertical"
                align="start"
                selectedKey={selected?.group}
                onSelectionChange={(key) => {
                  setSelectedIndex(items.findIndex((item) => item.group === key));
                  // Restore editor focus after the tab finishes handling the press.
                  requestAnimationFrame(() => {
                    if (!editor.isDestroyed) editor.view.focus();
                  });
                }}
                className="w-32 shrink-0"
              >
                <Tabs.ListContainer>
                  <Tabs.List aria-label={t("categories")}>
                    {slashGroups
                      .filter((group) => items.some((item) => item.group === group))
                      .map((group) => (
                        <Tabs.Tab key={group} id={group} className="whitespace-nowrap">
                          {t(`groups.${group}`)}
                          <Tabs.Indicator />
                        </Tabs.Tab>
                      ))}
                  </Tabs.List>
                </Tabs.ListContainer>
              </Tabs>
            )}
            <ScrollShadow
              ref={scroll}
              hideScrollBar
              className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
            >
              <ListBox
                id={listId}
                aria-label={t("label")}
                className="w-full min-w-0"
                selectionMode="none"
                onAction={(key) => {
                  const item = items.find((candidate) => candidate.id === key);
                  if (item) selectItem(item);
                }}
              >
                {visibleItems.map(renderOption)}
              </ListBox>
            </ScrollShadow>
          </div>
          {!query && (
            <>
              <Separator />
              <div className="text-muted flex shrink-0 items-center gap-2 px-4 py-2 text-xs">
                <Magnifier aria-hidden="true" className="size-3.5" />
                {t("hint")}
              </div>
            </>
          )}
        </>
      ) : (
        <EmptyState size="sm" className="px-4 py-4" role="status">
          <EmptyState.Header>
            <EmptyState.Title>{t("empty")}</EmptyState.Title>
            <EmptyState.Description>{t("retry")}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      )}
    </div>
  );
}
