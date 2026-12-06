import { Magnifier } from "@gravity-ui/icons";
import { EmptyState } from "@heroui-pro/react";
import type { RichTextEditorSuggestionMenuRenderProps } from "@heroui-pro/react/rich-text-editor";
import { Button, Kbd, Label, ListBox, ScrollShadow, Separator } from "@heroui/react";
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

  const renderOption = (item: SlashCommandItem) => {
    const active = selected?.id === item.id;
    return (
      <ListBox.Item
        key={item.id}
        id={item.id}
        textValue={item.title}
        ref={active ? highlight : undefined}
        data-active={active || undefined}
        data-slash-command-id={item.id}
        className={`group min-h-9 gap-3 px-2.5 pointer-coarse:min-h-11 ${active ? "bg-default" : "data-[hovered=true]:bg-transparent"}`}
      >
        <span
          aria-hidden="true"
          className="text-muted group-data-[active=true]:text-foreground grid size-5 shrink-0 place-items-center [&>svg]:size-4"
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
    <div
      ref={root}
      className="flex min-h-0 flex-col"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
        const id =
          event.target.closest<HTMLElement>("[data-slash-command-id]")?.dataset.slashCommandId;
        if (id && id !== selected?.id) setSelectedIndex(items.findIndex((item) => item.id === id));
      }}
    >
      {hasItems ? (
        <>
          <div className="flex min-h-0 max-sm:flex-col">
            {!query && (
              <div
                role="group"
                aria-label={t("categories")}
                className="bg-default/50 flex w-24 shrink-0 flex-col gap-0.5 overflow-y-auto p-1.5 max-sm:w-full max-sm:flex-row max-sm:overflow-x-auto"
              >
                {slashGroups
                  .filter((group) => items.some((item) => item.group === group))
                  .map((group) => (
                    <Button
                      key={group}
                      size="sm"
                      variant={selected?.group === group ? "secondary" : "ghost"}
                      aria-pressed={selected?.group === group}
                      preventFocusOnPress
                      className="justify-start px-2.5 max-sm:flex-1 pointer-coarse:min-h-11"
                      onPress={() => {
                        setSelectedIndex(items.findIndex((item) => item.group === group));
                        editor.view.focus();
                      }}
                    >
                      {t(`groups.${group}`)}
                    </Button>
                  ))}
              </div>
            )}
            <ScrollShadow
              ref={scroll}
              hideScrollBar
              className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-1"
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
                {items.filter((item) => query || item.group === selected?.group).map(renderOption)}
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
