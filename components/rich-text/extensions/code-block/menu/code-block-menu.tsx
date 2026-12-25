"use client";

import {
  Button,
  Dropdown,
  Header,
  Input,
  Label,
  Modal,
  TextField,
  ToggleButton,
  Tooltip,
} from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import { ChevronDown, Files, PlayFill, SquareDashedText } from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { useCallback, useLayoutEffect, useState } from "react";
import {
  activeCodeFile,
  codeBlockActions,
  selectedCodeBlock,
} from "../commands/code-block-actions";
import {
  codeFilesKey,
  codeSettingsButtons,
  type CodeViewMode,
} from "../storage/code-editing-state";
import { getCodeLineCount } from "../components/code-line-numbers";
import { codeFiles, CODE_GROUP } from "../utils/code-model";
import { readCodeBlockChrome, type CodeBlockChrome } from "../utils/code-block-chrome";
import { readCodeBlockFrame, type CodeBlockFrame } from "../utils/code-block-frame";
import {
  codeFocusRanges,
  compactCodePresentation,
  readCodePresentation,
  selectedCodeLines,
  toggleCodeFocus,
  type CodePresentation,
} from "../utils/code-presentation";
import {
  CODE_LANGUAGES,
  getSnippetLabel,
  resolveCodeLanguage,
  type CodeSnippet,
} from "../utils/code-snippets";
import { CopyCodeButton } from "../components/copy-code-button";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";
import { CodeAppearancePopover } from "./code-appearance-popover";
import {
  CodePresentationForm,
  type CodeFileDetails,
  type CodeSettingsPage,
} from "./code-presentation-form";

type CodeMenuDialog = "add" | "rename" | CodeSettingsPage;
const menuSize = "max-h-[min(26rem,75dvh)] overflow-y-auto";

function CodeBlockMenuActions({
  files,
  index,
  chrome,
  frame,
  showLineNumbers,
  settings,
  onFile,
  onMetadata,
  onDisplay,
  onSelect,
  viewMode,
  onViewMode,
  settingsButton,
  focusRange,
  onFocusLines,
}: {
  files: readonly CodeSnippet[];
  index: number;
  chrome: CodeBlockChrome;
  frame: CodeBlockFrame;
  showLineNumbers: boolean;
  settings: CodePresentation;
  onFile: (action: "add" | "duplicate" | "remove" | "left" | "right", name?: string) => void;
  onMetadata: (attrs: CodeFileDetails & { name?: string; language?: string | null }) => void;
  onDisplay: (attrs: {
    chrome?: CodeBlockChrome;
    frame?: CodeBlockFrame;
    showLineNumbers?: boolean;
    presentation?: Partial<CodePresentation> | null;
  }) => void;
  onSelect: (index: number) => void;
  viewMode: CodeViewMode;
  onViewMode: (mode: CodeViewMode) => void;
  settingsButton: (button: HTMLButtonElement | null) => void;
  focusRange: ReturnType<typeof selectedCodeLines> | null;
  onFocusLines: (value: string) => void;
}) {
  const t = useTranslations("CodeBlock");
  const file = files[index]!;
  const count = files.length;
  const [dialog, setDialog] = useState<{ action: CodeMenuDialog; open: boolean } | null>(null);
  const [draft, setDraft] = useState(settings);
  const [fileDraft, setFileDraft] = useState<CodeFileDetails>({});
  const [name, setName] = useState("");
  const action = dialog?.action;
  const formPage =
    action === "typography" || action === "playback" || action === "snippetDetails" ? action : null;
  const open = (action: CodeMenuDialog) => {
    setDraft(settings);
    setFileDraft({ fileName: file.fileName });
    setName(action === "rename" ? (file.name ?? "") : "");
    setDialog({ action, open: true });
  };
  const close = () => setDialog((current) => (current ? { ...current, open: false } : null));
  const title = t(
    action === "add"
      ? "addSnippet"
      : action === "rename"
        ? "renameSnippet"
        : action === "snippetDetails"
          ? "fileName"
          : (action ?? "menu")
  );
  const lang = resolveCodeLanguage(file.language) ?? file.language ?? "plain";
  const languageLabel =
    lang === "plain"
      ? t("plainText")
      : (CODE_LANGUAGES[lang as keyof typeof CODE_LANGUAGES] ?? lang);
  const focus = file.highlight ?? "";
  const lineCount = getCodeLineCount(file.code);
  const containsFocus = Boolean(
    focusRange &&
    codeFocusRanges(focus, lineCount).some(
      ({ from, count }) =>
        from <= focusRange.from && from + count >= focusRange.from + focusRange.count
    )
  );
  const updateSetting = <K extends keyof CodePresentation>(key: K, value: CodePresentation[K]) =>
    onDisplay({ presentation: compactCodePresentation({ ...settings, [key]: value }) });

  return (
    <>
      <RichTextEditor.ToolbarGroup aria-label={t("snippets")} className="shrink-0">
        <Dropdown>
          <Tooltip>
            <Button size="sm" variant="ghost" aria-label={t("snippets")}>
              <Files aria-hidden="true" />
              <span className="max-w-20 truncate max-[420px]:max-w-14">
                {getSnippetLabel(file, t("untitled"))}
              </span>
            </Button>
            <Tooltip.Content>{t("filesMenu")}</Tooltip.Content>
          </Tooltip>
          <Dropdown.Popover placement="bottom start" className={menuSize}>
            <Dropdown.Menu aria-label={t("snippets")}>
              {count > 1 && (
                <Dropdown.Section
                  aria-label={t("snippets")}
                  selectionMode="single"
                  selectedKeys={[`file-${index}`]}
                  onSelectionChange={(keys) => {
                    if (keys === "all") return;
                    const key = String([...keys][0] ?? "");
                    if (key.startsWith("file-")) onSelect(Number(key.slice(5)));
                  }}
                >
                  <Header>{t("snippets")}</Header>
                  {files.map((file, i) => {
                    const label = getSnippetLabel(file, t("untitled"));
                    return (
                      <Dropdown.Item key={i} id={`file-${i}`} textValue={label}>
                        <Label>{label}</Label>
                        <Dropdown.ItemIndicator />
                      </Dropdown.Item>
                    );
                  })}
                </Dropdown.Section>
              )}
              <Dropdown.Section aria-label={t("fileActions")}>
                <Header>{t("fileActions")}</Header>
                <Dropdown.Item id="add" textValue={t("addSnippet")} onAction={() => open("add")}>
                  <Label>{t("addSnippet")}</Label>
                </Dropdown.Item>
                <Dropdown.Item
                  id="rename"
                  textValue={t("renameSnippet")}
                  onAction={() => open("rename")}
                >
                  <Label>{t("renameSnippet")}</Label>
                </Dropdown.Item>
                {chrome === "windows" && (
                  <Dropdown.Item
                    id="title"
                    textValue={t("fileName")}
                    onAction={() => open("snippetDetails")}
                  >
                    <Label>{t("fileName")}</Label>
                  </Dropdown.Item>
                )}
                <Dropdown.Item
                  id="duplicate"
                  textValue={t("duplicateSnippet")}
                  onAction={() => onFile("duplicate")}
                >
                  <Label>{t("duplicateSnippet")}</Label>
                </Dropdown.Item>
                {count > 1 && (
                  <Dropdown.Item
                    id="initial"
                    textValue={t("defaultStep")}
                    isDisabled={Math.min(settings.defaultStep, count - 1) === index}
                    onAction={() => updateSetting("defaultStep", index)}
                  >
                    <Label>{t("defaultStep")}</Label>
                  </Dropdown.Item>
                )}
                {count > 1 && (
                  <Dropdown.Item
                    id="left"
                    textValue={t("moveLeft")}
                    isDisabled={index === 0}
                    onAction={() => onFile("left")}
                  >
                    <Label>{t("moveLeft")}</Label>
                  </Dropdown.Item>
                )}
                {count > 1 && (
                  <Dropdown.Item
                    id="right"
                    textValue={t("moveRight")}
                    isDisabled={index >= count - 1}
                    onAction={() => onFile("right")}
                  >
                    <Label>{t("moveRight")}</Label>
                  </Dropdown.Item>
                )}
                {focus && (
                  <Dropdown.Item
                    id="clearFocus"
                    textValue={t("clearFocus")}
                    onAction={() => onFocusLines("")}
                  >
                    <Label>{t("clearFocus")}</Label>
                  </Dropdown.Item>
                )}
              </Dropdown.Section>
              {count > 1 && (
                <Dropdown.Section aria-label={t("removeSnippet")}>
                  <Dropdown.Item
                    id="remove"
                    variant="danger"
                    textValue={t("removeSnippet")}
                    onAction={() => onFile("remove")}
                  >
                    <Label>{t("removeSnippet")}</Label>
                  </Dropdown.Item>
                </Dropdown.Section>
              )}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </RichTextEditor.ToolbarGroup>

      {file.language?.trim().toLowerCase() === "mermaid" && (
        <>
          <RichTextEditor.ToolbarSeparator orientation="vertical" />
          <RichTextEditor.ToolbarGroup aria-label={t("viewMode")} className="shrink-0">
            <Segment
              aria-label={t("viewMode")}
              selectedKey={viewMode}
              size="sm"
              variant="ghost"
              onSelectionChange={(key) => {
                if (key === "code" || key === "preview") onViewMode(key);
              }}
            >
              <Segment.Item id="code">{t("codeView")}</Segment.Item>
              <Segment.Item id="preview">{t("previewView")}</Segment.Item>
            </Segment>
          </RichTextEditor.ToolbarGroup>
        </>
      )}

      <RichTextEditor.ToolbarSeparator orientation="vertical" />
      <RichTextEditor.ToolbarGroup aria-label={t("source")} className="shrink-0">
        <Dropdown>
          <Button size="sm" variant="ghost" aria-label={t("language")}>
            <span className="max-w-22 truncate">{languageLabel}</span>
            <ChevronDown aria-hidden="true" />
          </Button>
          <Dropdown.Popover placement="bottom start" className={menuSize}>
            <Dropdown.Menu
              aria-label={t("language")}
              selectionMode="single"
              selectedKeys={[lang]}
              onAction={(key) => onMetadata({ language: key === "plain" ? null : String(key) })}
            >
              <Dropdown.Item id="plain" textValue={t("plainText")}>
                <Label>{t("plainText")}</Label>
                <Dropdown.ItemIndicator />
              </Dropdown.Item>
              {file.language && !resolveCodeLanguage(file.language) && (
                <Dropdown.Item id={file.language} textValue={file.language}>
                  <Label>{file.language}</Label>
                  <Dropdown.ItemIndicator />
                </Dropdown.Item>
              )}
              {Object.entries(CODE_LANGUAGES).map(([id, label]) => (
                <Dropdown.Item id={id} key={id} textValue={label}>
                  <Label>{label}</Label>
                  <Dropdown.ItemIndicator />
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
        <Tooltip>
          <ToggleButton
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label={t("focusLines")}
            isDisabled={!focusRange}
            isSelected={settings.focus && containsFocus}
            onChange={() => {
              if (focusRange)
                onFocusLines(
                  !settings.focus && containsFocus
                    ? focus
                    : toggleCodeFocus(focus, lineCount, focusRange)
                );
            }}
          >
            <SquareDashedText aria-hidden="true" />
          </ToggleButton>
          <Tooltip.Content>{t("focusSelectionHint")}</Tooltip.Content>
        </Tooltip>
      </RichTextEditor.ToolbarGroup>

      <RichTextEditor.ToolbarSeparator orientation="vertical" />
      <RichTextEditor.ToolbarGroup aria-label={t("display")} className="shrink-0">
        <CodeAppearancePopover
          chrome={chrome}
          frame={frame}
          settings={settings}
          showLineNumbers={showLineNumbers}
          onChrome={(chrome) => onDisplay({ chrome })}
          onFrame={(frame) => onDisplay({ frame })}
          onLineNumbers={(showLineNumbers) => onDisplay({ showLineNumbers })}
          onSetting={updateSetting}
          settingsButton={settingsButton}
          onReset={() =>
            onDisplay({
              presentation: null,
              chrome: "segment",
              frame: "inset",
              showLineNumbers: true,
            })
          }
        />
        <Tooltip>
          <Button
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label={t("typography")}
            onPress={() => open("typography")}
          >
            Aa
          </Button>
          <Tooltip.Content>{t("typography")}</Tooltip.Content>
        </Tooltip>
        {count > 1 && chrome !== "none" && (
          <Tooltip>
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label={t("playback")}
              onPress={() => open("playback")}
            >
              <PlayFill aria-hidden="true" />
            </Button>
            <Tooltip.Content>{t("playback")}</Tooltip.Content>
          </Tooltip>
        )}
        {chrome === "none" && settings.copyable && <CopyCodeButton copyText={file.code} />}
      </RichTextEditor.ToolbarGroup>

      <Modal
        isOpen={dialog?.open ?? false}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Modal.Backdrop>
          <Modal.Container size={action === "typography" ? "md" : "sm"} scroll="inside">
            <Modal.Dialog aria-label={title}>
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>{title}</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <form
                  id="code-block-settings"
                  onSubmit={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (formPage === "snippetDetails")
                      onMetadata({ fileName: fileDraft.fileName?.trim() || null });
                    else if (formPage) onDisplay({ presentation: compactCodePresentation(draft) });
                    else if (name.trim() && action === "add") onFile("add", name.trim());
                    else if (name.trim()) onMetadata({ name: name.trim() });
                    close();
                  }}
                >
                  {formPage ? (
                    <CodePresentationForm
                      key={formPage}
                      page={formPage}
                      settings={draft}
                      onChange={setDraft}
                      details={fileDraft}
                      onDetails={setFileDraft}
                    />
                  ) : (
                    <TextField autoFocus value={name} onChange={setName} name="snippetName">
                      <Label>{t("snippetName")}</Label>
                      <Input maxLength={80} placeholder={t("snippetNamePlaceholder")} />
                    </TextField>
                  )}
                </form>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="ghost" onPress={close}>
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  form="code-block-settings"
                  isDisabled={!formPage && !name.trim()}
                >
                  {t(action === "add" ? "confirmAdd" : "save")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
export function CodeBlockMenu() {
  const t = useTranslations("CodeBlock");
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const target = useRichTextEditorState(
    ({ editor }) => {
      const target = selectedCodeBlock(editor.state);
      if (!target) return null;
      const { $from, $to } = editor.state.selection;
      const index = activeCodeFile(editor.state, target.node);
      const file = target.node.type.name === CODE_GROUP ? target.node.child(index) : target.node;
      const inFile = $from.parent === file && $from.sameParent($to);
      return {
        ...target,
        index,
        viewMode:
          codeFilesKey.getState(editor.state)?.viewModes.get(target.node.attrs.codeId) ?? "code",
        from: inFile ? $from.parentOffset : null,
        to: inFile ? $to.parentOffset : null,
      };
    },
    (previous, next) =>
      previous?.node === next?.node &&
      previous?.pos === next?.pos &&
      previous?.index === next?.index &&
      previous?.viewMode === next?.viewMode &&
      previous?.from === next?.from &&
      previous?.to === next?.to
  );
  const shouldShow = useCallback(
    ({ editor, view, state }: ShouldShowProps) =>
      editor.isEditable && !view.dragging && Boolean(selectedCodeBlock(state)),
    []
  );
  const reference = useCallback(() => {
    if (!editor || editor.isDestroyed) return null;
    const target = selectedCodeBlock(editor.state);
    const anchor = target ? editor.view.nodeDOM(target.pos) : null;
    if (!(anchor instanceof HTMLElement)) return null;
    return {
      contextElement: anchor,
      getBoundingClientRect: () => {
        const rect = anchor.getBoundingClientRect();
        // A trailing empty paragraph is the pointer target for leaving the block.
        // Keep it reachable when the toolbar flips below the source.
        const next = anchor.nextElementSibling;
        if (!(next instanceof HTMLParagraphElement) || next.textContent) return rect;
        const bottom = Math.max(rect.bottom, next.getBoundingClientRect().bottom);
        return new DOMRect(rect.x, rect.y, rect.width, bottom - rect.top);
      },
    };
  }, [editor]);
  const position = target?.pos;
  const chrome = target?.node.attrs.chrome;
  useLayoutEffect(() => {
    if (!editor || position === undefined) return;
    const page = editor.view.dom.ownerDocument.defaultView;
    if (!page) return;
    let frame = 0;
    const updatePosition = () => {
      if (frame) return;
      frame = page.requestAnimationFrame(() => {
        frame = 0;
        if (!editor.isDestroyed) editor.commands.setMeta("code-block-menu", "updatePosition");
      });
    };
    updatePosition();
    // Highlighting and diagram rendering can change the block height after selection.
    const block = editor.view.nodeDOM(position);
    const observer = new ResizeObserver(updatePosition);
    if (block instanceof HTMLElement) observer.observe(block);
    // Tiptap observes the editor scroll container below. The page can scroll independently.
    page.addEventListener("scroll", updatePosition, { passive: true });
    return () => {
      observer.disconnect();
      page.cancelAnimationFrame(frame);
      page.removeEventListener("scroll", updatePosition);
    };
  }, [editor, position, chrome]);

  if (!editor || isDisabled || isReadOnly) return null;
  const scrollTarget = editor.view.dom.closest<HTMLElement>(
    '[data-slot="rich-text-editor-content"]'
  );

  return (
    <BubbleMenu
      aria-label={t("menu")}
      pluginKey="code-block-menu"
      shouldShow={shouldShow}
      getReferencedVirtualElement={reference}
      options={{
        placement: "top",
        offset: 6,
        scrollTarget: scrollTarget ?? undefined,
        flip: { boundary: scrollTarget ?? undefined, padding: 8, crossAxis: false },
        shift: { padding: 8 },
        hide: true,
      }}
      toolbarProps={{ className: "max-w-[calc(100dvw-1rem)] flex-wrap" }}
      updateDelay={0}
    >
      {target && <SelectedCodeActions editor={editor} target={target} />}
    </BubbleMenu>
  );
}

function SelectedCodeActions({
  editor,
  target,
}: {
  editor: NonNullable<ReturnType<typeof useRichTextEditor>["editor"]>;
  target: NonNullable<ReturnType<typeof selectedCodeBlock>> & {
    index: number;
    viewMode: CodeViewMode;
    from: number | null;
    to: number | null;
  };
}) {
  const t = useTranslations("CodeBlock");
  const { node, index } = target;
  const files: CodeSnippet[] =
    node.type.name === CODE_GROUP
      ? codeFiles(node.toJSON())
      : [
          {
            name: node.attrs.name,
            fileName: node.attrs.fileName,
            language: node.attrs.language,
            highlight: node.attrs.highlight,
            code: node.textContent,
          },
        ];
  const file = files[index]!;
  const chrome = readCodeBlockChrome(node.attrs.chrome);
  const frame = readCodeBlockFrame(node.attrs.frame);
  const settings = readCodePresentation(node.attrs.presentation);
  const showLineNumbers = node.attrs.showLineNumbers !== false;
  const actions = codeBlockActions(editor, target, index);
  const settingsButton = useCallback(
    (button: HTMLButtonElement | null) => {
      if (editor.isDestroyed) return;
      if (button) codeSettingsButtons.set(editor.view, button);
      else codeSettingsButtons.delete(editor.view);
    },
    [editor]
  );
  return (
    <CodeBlockMenuActions
      key={`${node.attrs.codeId}-${index}`}
      chrome={chrome}
      frame={frame}
      showLineNumbers={showLineNumbers}
      index={index}
      settings={settings}
      files={files}
      onSelect={actions.select}
      viewMode={target.viewMode}
      onViewMode={actions.viewMode}
      settingsButton={settingsButton}
      focusRange={
        target.from === null || target.to === null
          ? null
          : selectedCodeLines(file.code, target.from, target.to)
      }
      onFocusLines={actions.focusLines}
      onDisplay={actions.display}
      onMetadata={actions.metadata}
      onFile={(action, name) =>
        actions.file(action, name, `${file.name ?? t("untitled")} ${t("copySuffix")}`)
      }
    />
  );
}
