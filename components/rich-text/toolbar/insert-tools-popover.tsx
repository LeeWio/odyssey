import { Magnifier, Plus } from "@/components/icons/gravity";
import { Button, Input, Popover } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { EmojiToolbarPicker } from "../extensions/emoji/components/emoji-toolbar-picker";
import { MathInsertPopover } from "../extensions/mathematics/components/math-insert-popover";
import { MultiColumnMenu } from "../extensions/multi-column/components/multi-column-menu";
import { slashGroups, useInsertItems, type SlashCommandItem } from "./slash-commands";
import { TableSelector } from "../extensions/table/components/table-selector";

export function InsertToolsPopover() {
  const t = useTranslations("EditorDraft");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const getItems = useInsertItems();
  const items = open && editor ? getItems({ editor, query }) : [];

  useEffect(() => {
    if (!editor || !open) return;
    const close = () => setOpen(false);
    editor.on("update", close);
    return () => {
      editor.off("update", close);
    };
  }, [editor, open]);

  function renderCommand(item: SlashCommandItem) {
    if (!editor) return null;
    switch (item.id) {
      case "table":
        return (
          <TableSelector
            key={item.id}
            onSelect={(rows, cols) =>
              editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
            }
          />
        );
      case "columns":
        return <MultiColumnMenu key={item.id} />;
      case "equation":
        return <MathInsertPopover key={item.id} />;
      case "emoji":
        return <EmojiToolbarPicker key={item.id} label={t("toolbar.emoji")} />;
      default:
        return (
          <Button
            key={item.id}
            aria-label={
              item.id === "callout"
                ? t("insertCallout")
                : item.id === "image"
                  ? t("toolbar.image")
                  : item.title
            }
            size="sm"
            variant="ghost"
            onPress={() => {
              const from = editor.state.selection.from;
              setOpen(false);
              item.command({ editor, item, range: { from, to: from }, query, text: "" });
            }}
          >
            {item.icon}
            {item.title}
          </Button>
        );
    }
  }

  return (
    <Popover
      isOpen={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) setQuery("");
      }}
    >
      <Button size="sm" variant="secondary" isDisabled={!editor || isDisabled || isReadOnly}>
        <Plus aria-hidden="true" className="size-4" />
        {t("toolbar.insert")}
      </Button>
      <Popover.Content
        placement="bottom start"
        className="max-w-[calc(100dvw-1rem)] bg-[var(--glass-pinned-surface,var(--overlay))]"
      >
        <Popover.Dialog
          aria-label={t("toolbar.insert")}
          className="flex max-h-[min(32rem,65dvh)] w-[min(22rem,calc(100dvw-3rem))] flex-col gap-2"
        >
          <div className="relative shrink-0">
            <Magnifier
              aria-hidden="true"
              className="text-muted pointer-events-none absolute start-3 top-1/2 z-10 size-4 -translate-y-1/2"
            />
            <Input
              aria-label={t("toolbar.searchInsert")}
              placeholder={t("toolbar.searchInsert")}
              className="w-full ps-9"
              value={query}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key !== "ArrowDown" && !(event.key === "Enter" && query.trim())) return;
                const first =
                  resultsRef.current?.querySelector<HTMLButtonElement>("button:enabled");
                if (!first) return;
                event.preventDefault();
                if (event.key === "Enter") first.click();
                else first.focus();
              }}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {!query.trim() && (
            <div
              role="group"
              aria-label={t("slash.categories")}
              className="flex shrink-0 gap-1 sm:hidden"
            >
              {slashGroups
                .filter((group) => items.some((item) => item.group === group))
                .map((group) => (
                  <Button
                    key={group}
                    size="sm"
                    variant="tertiary"
                    className="flex-1 px-1.5"
                    onPress={() => {
                      const section = resultsRef.current?.querySelector<HTMLElement>(
                        `[data-insert-group="${group}"]`
                      );
                      section
                        ?.querySelector<HTMLButtonElement>("button:enabled")
                        ?.focus({ preventScroll: true });
                      section?.scrollIntoView({ block: "start", inline: "nearest" });
                    }}
                  >
                    {t(`slash.groups.${group}`)}
                  </Button>
                ))}
            </div>
          )}
          <div
            ref={resultsRef}
            className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain"
          >
            {slashGroups.map((group) => {
              const rows = items.filter((item) => item.group === group);
              return (
                rows.length > 0 && (
                  <section
                    key={group}
                    data-insert-group={group}
                    aria-label={t(`slash.groups.${group}`)}
                  >
                    <h3 className="text-muted px-2 pb-1 text-xs font-medium">
                      {t(`slash.groups.${group}`)}
                    </h3>
                    <div className="grid grid-cols-1 gap-x-1 sm:grid-cols-2 [&_button]:min-w-0 [&_button]:justify-start [&_button]:gap-2 pointer-coarse:[&_button]:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0">
                      {rows.map(renderCommand)}
                    </div>
                  </section>
                )
              );
            })}
            {items.length === 0 && (
              <p role="status" className="text-muted px-2 py-4 text-sm">
                {t("slash.empty")}
              </p>
            )}
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
