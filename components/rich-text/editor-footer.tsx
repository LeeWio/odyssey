"use client";

import { useTranslations } from "next-intl";
import { Keyboard, Bold, Italic, ListUl } from "@/components/icons/gravity";

import { Button, Kbd, Modal } from "@heroui/react";
import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useMediaQuery } from "@mantine/hooks";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";

const SHORTCUT_GROUPS = [
  {
    label: "shortcut.editing",
    shortcuts: [
      { action: "toolbar.undo", keys: ["⌘/Ctrl", "Z"] },
      { action: "toolbar.redo", keys: ["⌘/Ctrl", "Shift", "Z"] },
      { action: "toolbar.find", keys: ["⌘/Ctrl", "F"] },
    ],
  },
  {
    label: "shortcut.formatting",
    shortcuts: [
      { action: "toolbar.bold", keys: ["⌘/Ctrl", "B"] },
      { action: "toolbar.italic", keys: ["⌘/Ctrl", "I"] },
      { action: "toolbar.underline", keys: ["⌘/Ctrl", "U"] },
      { action: "toolbar.code", keys: ["⌘/Ctrl", "E"] },
    ],
  },
  {
    label: "toolbar.blocks",
    shortcuts: [
      { action: "slash.commands.heading-1", keys: ["⌘/Ctrl", "Alt", "1"] },
      { action: "slash.commands.code-block", keys: ["⌘/Ctrl", "Alt", "C"] },
      { action: "slash.commands.task-list", keys: ["⌘/Ctrl", "Shift", "9"] },
      { action: "shortcut.blockMenu", keys: ["Shift", "F10"] },
      { action: "shortcut.indent", keys: ["Tab"] },
    ],
  },
  {
    label: "shortcut.tables",
    shortcuts: [
      { action: "shortcut.cellMenu", keys: ["Shift", "F10"] },
      { action: "shortcut.focusTable", keys: ["Alt", "F10"] },
      { action: "shortcut.extend", keys: ["Shift", "Arrow"] },
      { action: "shortcut.leave", keys: ["Esc"] },
      { action: "shortcut.after", keys: ["⌘/Ctrl", "Enter"] },
      { action: "shortcut.before", keys: ["⌘/Ctrl", "Shift", "Enter"] },
    ],
  },
] as const;

function watchViewport(update: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", update);
  return () => viewport?.removeEventListener("resize", update);
}
function keyboardVisible() {
  const viewport = window.visualViewport;
  return !!viewport && viewport.scale === 1 && window.innerHeight - viewport.height > 120;
}
function KeyboardTools() {
  const t = useTranslations("EditorDraft");
  return (
    <div
      className="flex min-w-0 items-center gap-1 overflow-x-auto"
      role="group"
      aria-label={t("writing.keyboard")}
    >
      <RichTextEditor.ToggleButton
        command="bold"
        aria-label={t("toolbar.bold")}
        tooltip={t("toolbar.bold")}
      >
        <Bold aria-hidden />
      </RichTextEditor.ToggleButton>
      <RichTextEditor.ToggleButton
        command="italic"
        aria-label={t("toolbar.italic")}
        tooltip={t("toolbar.italic")}
      >
        <Italic aria-hidden />
      </RichTextEditor.ToggleButton>
      <RichTextEditor.CommandButton
        isIconOnly
        aria-label={t("slash.commands.bullet-list")}
        tooltip={t("slash.commands.bullet-list")}
        onCommand={(editor) => {
          if (editor.isEditable && !editor.view.composing)
            editor.chain().focus().toggleBulletList().run();
        }}
      >
        <ListUl aria-hidden />
      </RichTextEditor.CommandButton>
      <RichTextEditor.CommandButton
        isIconOnly
        aria-label={t("writing.hideKeyboard")}
        tooltip={t("writing.hideKeyboard")}
        onCommand={(editor) => {
          if (!editor.view.composing) editor.commands.blur();
        }}
      >
        <Keyboard aria-hidden />
      </RichTextEditor.CommandButton>
    </div>
  );
}

export function EditorFooter({ children }: { children?: ReactNode }) {
  const { editor } = useRichTextEditor();
  const t = useTranslations("EditorDraft");
  const compact = useMediaQuery("(width < 40rem)");
  const keyboard = useSyncExternalStore(watchViewport, keyboardVisible, () => false) && compact;
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.metaKey || event.ctrlKey) ||
        event.key !== "/"
      ) {
        return;
      }

      const target = event.target;

      if (
        !(target instanceof Element) ||
        !editor?.view.dom.closest('[data-slot="rich-text-editor"]')?.contains(target)
      ) {
        return;
      }

      event.preventDefault();
      setIsShortcutHelpOpen(true);
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [editor]);

  return (
    <>
      <RichTextEditor.Footer className="shrink-0">
        {keyboard ? (
          <KeyboardTools />
        ) : (
          <RichTextEditor.CharacterCount>
            {({ characters, words }) =>
              t(compact ? "writing.shortCount" : "shortcut.stats", { characters, words })
            }
          </RichTextEditor.CharacterCount>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {children}
          {!keyboard && (
            <Button
              aria-label={t("shortcut.short")}
              isIconOnly={compact}
              size="sm"
              variant="tertiary"
              onPress={() => setIsShortcutHelpOpen(true)}
            >
              <Keyboard aria-hidden="true" className="size-4" />
              {compact ? null : t("shortcut.short")}
            </Button>
          )}
        </div>
      </RichTextEditor.Footer>

      <Modal>
        <Modal.Backdrop isOpen={isShortcutHelpOpen} onOpenChange={setIsShortcutHelpOpen}>
          <Modal.Container>
            <Modal.Dialog aria-label={t("shortcut.title")}>
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>{t("shortcut.title")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex max-h-[60vh] flex-col gap-5">
                {SHORTCUT_GROUPS.map((group) => (
                  <section aria-labelledby={`shortcut-group-${group.label}`} key={group.label}>
                    <h3
                      className="text-muted mb-2 text-xs font-medium"
                      id={`shortcut-group-${group.label}`}
                    >
                      {t(group.label)}
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {group.shortcuts.map((shortcut) => (
                        <li
                          className="flex min-h-8 items-center justify-between gap-4 text-sm"
                          key={shortcut.action}
                        >
                          <span>{t(shortcut.action)}</span>
                          <span
                            className="flex items-center gap-1"
                            aria-label={shortcut.keys.join(" plus ")}
                          >
                            {shortcut.keys.map((key) => (
                              <Kbd key={key}>
                                <Kbd.Content>{key}</Kbd.Content>
                              </Kbd>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={() => setIsShortcutHelpOpen(false)}>
                  {t("closeShort")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
