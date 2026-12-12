"use client";

import arrowDownIcon from "@iconify-icons/gravity-ui/arrow-down";
import arrowUpIcon from "@iconify-icons/gravity-ui/arrow-up";
import arrowUturnCwRightIcon from "@iconify-icons/gravity-ui/arrow-uturn-cw-right";
import circleCheckIcon from "@iconify-icons/gravity-ui/circle-check";
import codeIcon from "@iconify-icons/gravity-ui/code";
import copyIcon from "@iconify-icons/gravity-ui/copy";
import copyPlusIcon from "@iconify-icons/gravity-ui/copy-plus";
import gripIcon from "@iconify-icons/gravity-ui/grip";
import heading1Icon from "@iconify-icons/gravity-ui/heading-1";
import heading2Icon from "@iconify-icons/gravity-ui/heading-2";
import heading3Icon from "@iconify-icons/gravity-ui/heading-3";
import listOlIcon from "@iconify-icons/gravity-ui/list-ol";
import listUlIcon from "@iconify-icons/gravity-ui/list-ul";
import quoteOpenIcon from "@iconify-icons/gravity-ui/quote-open";
import textIcon from "@iconify-icons/gravity-ui/text";
import trashBinIcon from "@iconify-icons/gravity-ui/trash-bin";
import { useTranslations } from "next-intl";
import { Button, Dropdown, Header, Label } from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type { NestedOptions } from "@tiptap/extension-drag-handle";
import DragHandle from "@tiptap/extension-drag-handle-react";
import { NodeSelection } from "@tiptap/pm/state";
import { Icon } from "@iconify/react";
import { useEffect, useMemo, useState } from "react";
import { useContentItemState } from "./hooks/use-content-item-state";
import { useContentItemActions } from "./hooks/use-content-item-actions";

const NESTED_DRAG_OPTIONS: NestedOptions = {
  edgeDetection: "left",
  rules: [
    {
      id: "table-controls",
      evaluate: ({ $pos, depth }) => {
        // Keep the block grip on the whole table. Its own grips manipulate the grid.
        for (let parent = depth - 1; parent > 0; parent--) {
          if ($pos.node(parent).type.spec.tableRole === "table") return 1000;
        }
        return 0;
      },
    },
  ],
};

export function ContentItemMenu() {
  const names = useTranslations("EditorDraft.slash.commands");
  const t = useTranslations("EditorDraft.blockMenu");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [announcement, setAnnouncement] = useState("");
  const { activeBlock, setActiveBlock, isMenuOpen, setIsMenuOpen, siblingAvailability } =
    useContentItemState();

  const actions = useContentItemActions(activeBlock?.node ?? null, activeBlock?.position ?? -1);

  const isTaskNode = useMemo(() => {
    if (!editor || !activeBlock) return false;
    if (activeBlock.node.type.name === "taskItem") return true;

    try {
      const resolved = editor.state.doc.resolve(activeBlock.position);
      for (let depth = resolved.depth; depth > 0; depth -= 1) {
        if (resolved.node(depth).type.name === "taskItem") {
          return true;
        }
      }
    } catch {
      // Defensive fallback
    }
    return false;
  }, [editor, activeBlock]);

  const selectBlock = () => {
    if (!editor || !activeBlock) return false;

    return editor.chain().focus().setNodeSelection(activeBlock.position).run();
  };

  const handleOpenChange = (nextIsOpen: boolean) => {
    if (!editor) return;

    setIsMenuOpen(nextIsOpen);

    if (nextIsOpen) {
      selectBlock();
      // The React wrapper registers the plugin directly, so it is controlled through plugin meta.
      editor.commands.setMeta("lockDragHandle", true);
    } else {
      editor.commands.setMeta("lockDragHandle", false);
    }
  };

  useEffect(() => {
    if (!editor || isDisabled || isReadOnly) return;

    const handleKeyboardOpen = (event: KeyboardEvent) => {
      const isContextMenuKey = event.key === "ContextMenu" || event.key === "Apps";
      const isShiftF10 = event.shiftKey && event.key === "F10";

      if (
        event.defaultPrevented ||
        event.isComposing ||
        (!isContextMenuKey && !isShiftF10) ||
        !editor.isFocused ||
        isMenuOpen
      ) {
        return;
      }

      if (editor.state.selection instanceof NodeSelection && editor.state.selection.node?.isBlock) {
        const { from, node } = editor.state.selection;
        setActiveBlock({ node, position: from });
        editor.commands.setMeta("lockDragHandle", true);
        setIsMenuOpen(true);
        event.preventDefault();
        return;
      }

      const resolvedSelection = editor.state.doc.resolve(editor.state.selection.from);
      for (let depth = resolvedSelection.depth; depth > 0; depth -= 1) {
        const node = resolvedSelection.node(depth);
        if (!node.isBlock) continue;

        const position = resolvedSelection.before(depth);
        setActiveBlock({ node, position });
        editor.chain().focus().setNodeSelection(position).run();
        editor.commands.setMeta("lockDragHandle", true);
        setIsMenuOpen(true);
        event.preventDefault();
        return;
      }
    };

    document.addEventListener("keydown", handleKeyboardOpen);
    return () => document.removeEventListener("keydown", handleKeyboardOpen);
  }, [editor, isDisabled, isMenuOpen, isReadOnly, setActiveBlock, setIsMenuOpen]);

  if (!editor || isDisabled || isReadOnly) return null;

  const runAction = async (action: string) => {
    if (!activeBlock) return;

    if (action === "copy") {
      const copied = await actions.copyNodeToClipboard();
      setAnnouncement(copied ? t("copied") : t("failed"));
    } else if (action === "duplicate") {
      actions.duplicateNode();
      setAnnouncement(t("duplicated"));
    } else if (action === "delete") {
      actions.deleteNode();
      setAnnouncement(t("deleted"));
      setActiveBlock(null);
    } else if (action === "move-up") {
      actions.moveNodeUp();
      setAnnouncement(t("movedUp"));
    } else if (action === "move-down") {
      actions.moveNodeDown();
      setAnnouncement(t("movedDown"));
    }

    // Context Task Actions
    else if (action === "task-toggle") {
      actions.toggleTaskChecked();
      setAnnouncement(t("toggled"));
    }

    setIsMenuOpen(false);
    editor.commands.setMeta("lockDragHandle", false);
  };

  const handleTurnInto = (key: string) => {
    if (!activeBlock) return;

    if (key === "paragraph") {
      actions.toggleNodeType("paragraph");
      setAnnouncement(t("converted", { name: names("paragraph") }));
    } else if (key === "heading-1") {
      actions.toggleNodeType("heading", { level: 1 });
      setAnnouncement(t("converted", { name: names("heading-1") }));
    } else if (key === "heading-2") {
      actions.toggleNodeType("heading", { level: 2 });
      setAnnouncement(t("converted", { name: names("heading-2") }));
    } else if (key === "heading-3") {
      actions.toggleNodeType("heading", { level: 3 });
      setAnnouncement(t("converted", { name: names("heading-3") }));
    } else if (key === "bullet-list") {
      actions.toggleNodeType("bulletList");
      setAnnouncement(t("converted", { name: names("bullet-list") }));
    } else if (key === "ordered-list") {
      actions.toggleNodeType("orderedList");
      setAnnouncement(t("converted", { name: names("ordered-list") }));
    } else if (key === "blockquote") {
      actions.toggleNodeType("blockquote");
      setAnnouncement(t("converted", { name: names("blockquote") }));
    } else if (key === "code-block") {
      actions.toggleNodeType("codeBlock");
      setAnnouncement(t("converted", { name: names("code-block") }));
    }

    setIsMenuOpen(false);
    editor.commands.setMeta("lockDragHandle", false);
  };

  return (
    <>
      <DragHandle
        className={`-translate-y-1 transition-[top,left,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:transition-none data-[dragging=true]:transition-none ${activeBlock?.node.type.spec.tableRole === "table" ? "-translate-x-[18px]" : "translate-x-1.5"}`}
        editor={editor}
        nested={NESTED_DRAG_OPTIONS}
        onElementDragStart={() => selectBlock()}
        onNodeChange={({ node, pos }) => {
          if (!node || pos < 0) {
            if (!isMenuOpen) setActiveBlock(null);
            return;
          }

          setActiveBlock({ node, position: pos });
        }}
      >
        <Dropdown trigger="longPress" isOpen={isMenuOpen} onOpenChange={handleOpenChange}>
          <Button
            aria-label={t("actions")}
            aria-keyshortcuts="Shift+F10"
            className="cursor-grab active:cursor-grabbing"
            isIconOnly
            size="sm"
            variant="ghost"
            onPress={selectBlock}
          >
            <Icon icon={gripIcon} aria-hidden="true" className="size-4" />
          </Button>
          <Dropdown.Popover placement="bottom start">
            <Dropdown.Menu aria-label={t("actions")} onAction={(key) => runAction(String(key))}>
              {/* Context-Aware Section: Task Item */}
              {isTaskNode && (
                <Dropdown.Section>
                  <Header>{t("tasks")}</Header>
                  <Dropdown.Item id="task-toggle" textValue={t("toggle")}>
                    <Icon icon={circleCheckIcon} className="text-muted size-4 shrink-0" />
                    <Label>{t("toggle")}</Label>
                  </Dropdown.Item>
                </Dropdown.Section>
              )}

              {/* General Section */}
              <Dropdown.Section>
                <Header>{t("actions")}</Header>
                <Dropdown.Item
                  id="move-up"
                  isDisabled={!siblingAvailability.canMoveUp}
                  textValue={t("up")}
                >
                  <Icon icon={arrowUpIcon} aria-hidden="true" className="size-4" />
                  <Label>{t("up")}</Label>
                </Dropdown.Item>
                <Dropdown.Item
                  id="move-down"
                  isDisabled={!siblingAvailability.canMoveDown}
                  textValue={t("down")}
                >
                  <Icon icon={arrowDownIcon} aria-hidden="true" className="size-4" />
                  <Label>{t("down")}</Label>
                </Dropdown.Item>

                {activeBlock?.node.isTextblock && (
                  <Dropdown.SubmenuTrigger>
                    <Dropdown.Item id="turn-into" textValue={t("turn")}>
                      <Icon icon={arrowUturnCwRightIcon} className="size-4 shrink-0" />
                      <Label>{t("turn")}</Label>
                      <Dropdown.SubmenuIndicator />
                    </Dropdown.Item>
                    <Dropdown.Popover>
                      <Dropdown.Menu
                        aria-label={t("options")}
                        onAction={(key) => handleTurnInto(String(key))}
                      >
                        <Dropdown.Item id="paragraph" textValue={names("paragraph")}>
                          <Icon icon={textIcon} className="text-muted size-4 shrink-0" />
                          <Label>{names("paragraph")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="heading-1" textValue={names("heading-1")}>
                          <Icon icon={heading1Icon} className="text-muted size-4 shrink-0" />
                          <Label>{names("heading-1")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="heading-2" textValue={names("heading-2")}>
                          <Icon icon={heading2Icon} className="text-muted size-4 shrink-0" />
                          <Label>{names("heading-2")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="heading-3" textValue={names("heading-3")}>
                          <Icon icon={heading3Icon} className="text-muted size-4 shrink-0" />
                          <Label>{names("heading-3")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="bullet-list" textValue={names("bullet-list")}>
                          <Icon icon={listUlIcon} className="text-muted size-4 shrink-0" />
                          <Label>{names("bullet-list")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="ordered-list" textValue={names("ordered-list")}>
                          <Icon icon={listOlIcon} className="text-muted size-4 shrink-0" />
                          <Label>{names("ordered-list")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="blockquote" textValue={names("blockquote")}>
                          <Icon icon={quoteOpenIcon} className="text-muted size-4 shrink-0" />
                          <Label>{names("blockquote")}</Label>
                        </Dropdown.Item>
                        <Dropdown.Item id="code-block" textValue={names("code-block")}>
                          <Icon icon={codeIcon} className="text-muted size-4 shrink-0" />
                          <Label>{names("code-block")}</Label>
                        </Dropdown.Item>
                      </Dropdown.Menu>
                    </Dropdown.Popover>
                  </Dropdown.SubmenuTrigger>
                )}

                <Dropdown.Item id="copy" textValue={t("copyBlock")}>
                  <Icon icon={copyIcon} aria-hidden="true" className="size-4" />
                  <Label>{t("copy")}</Label>
                </Dropdown.Item>
                <Dropdown.Item
                  id="duplicate"
                  isDisabled={!actions.canDuplicate}
                  textValue={t("duplicateBlock")}
                >
                  <Icon icon={copyPlusIcon} aria-hidden="true" className="size-4" />
                  <Label>{t("duplicate")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="delete" textValue={t("deleteBlock")} variant="danger">
                  <Icon icon={trashBinIcon} aria-hidden="true" className="size-4" />
                  <Label>{t("delete")}</Label>
                </Dropdown.Item>
              </Dropdown.Section>
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </DragHandle>
      <span aria-live="polite" className="sr-only" role="status">
        {announcement}
      </span>
    </>
  );
}
