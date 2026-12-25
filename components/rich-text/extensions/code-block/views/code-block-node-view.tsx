"use client";
import {
  NodeViewContent,
  NodeViewWrapper,
  useEditorState,
  type NodeViewProps,
} from "@tiptap/react";
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { CodeOverflow } from "../components/code-overflow";
import { useTranslations } from "next-intl";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { readCodeBlockChrome } from "../utils/code-block-chrome";
import { readCodeBlockFrame } from "../utils/code-block-frame";
import { CodeLineNumbers, getCodeLineCount } from "../components/code-line-numbers";
import { codeFiles, CODE_GROUP, CODE_SNIPPET, defaultCodeFileIndex } from "../utils/code-model";
import { activeCodeFile, selectCodeFile, selectedCodeBlock } from "../commands/code-block-actions";
import { codeFilesKey, type CodeViewMode } from "../storage/code-editing-state";
import { CodeWidget } from "../components/code-widget";
import { ReadingCodeWidget } from "../reading/reading-code-widget";
import { CodeFocusBands } from "../components/code-preview";
import { MermaidPreview } from "../components/mermaid-preview";
import {
  CODE_SOURCE_GEOMETRY,
  CODE_TEXT_CLASSES,
  readCodePresentation,
} from "../utils/code-presentation";
import { useCodeMorph } from "../hooks/use-code-morph";
import { useCodePlayback } from "../hooks/use-code-playback";

export function CodeBlockNodeView({ editor, getPos, node }: NodeViewProps) {
  const t = useTranslations("CodeBlock");
  const wrapper = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPreference();
  const scrolls = (editor.storage.codeEditing as { scrolls: Map<string, { x: number; y: number }> })
    .scrolls;
  useLayoutEffect(() => {
    if (node.type.name === CODE_GROUP) return;
    const root = wrapper.current,
      pre = root?.querySelector("pre"),
      viewport = root?.querySelector("[data-code-scroll]");
    if (!pre || !viewport) return;
    const saved = scrolls.get(node.attrs.codeId);
    if (saved) {
      pre.scrollLeft = saved.x;
      viewport.scrollTop = saved.y;
    }
    const remember = () => {
      if (!root?.getBoundingClientRect().height) return;
      scrolls.delete(node.attrs.codeId);
      scrolls.set(node.attrs.codeId, { x: pre.scrollLeft, y: viewport.scrollTop });
      if (scrolls.size > 128) scrolls.delete(scrolls.keys().next().value!);
    };
    pre.addEventListener("scroll", remember);
    viewport.addEventListener("scroll", remember);
    return () => {
      pre.removeEventListener("scroll", remember);
      viewport.removeEventListener("scroll", remember);
    };
  }, [node.attrs.codeId, node.type.name, scrolls]);
  const editable = useSyncExternalStore(
    useCallback(
      (notify) => {
        editor.on("update", notify);
        return () => {
          editor.off("update", notify);
        };
      },
      [editor]
    ),
    () => !editor.isDestroyed && editor.isEditable,
    () => false
  );
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      doc: editor.state.doc,
      files: codeFilesKey.getState(editor.state),
      viewModes: codeFilesKey.getState(editor.state)?.viewModes,
      editable: editor.isEditable,
    }),
  });
  const group = node.type.name === CODE_GROUP;
  useLayoutEffect(() => {
    if (node.type.name === CODE_GROUP) return;
    const source = wrapper.current?.querySelector<HTMLElement>("pre[data-node-view-content-react]");
    if (!source) return;
    // Keep one editing host (the PM root) and make the PM-owned contentDOM a block, not inline markup.
    source.toggleAttribute("data-code-source", editable);
    if (!editable) return;
    source.setAttribute("aria-label", t("source"));
    source.setAttribute("data-language", node.attrs.language ?? "");
    source.setAttribute("spellcheck", "false");
    source.setAttribute("autocapitalize", "off");
    source.setAttribute("autocorrect", "off");
    source.className = `${CODE_SOURCE_GEOMETRY} ${CODE_TEXT_CLASSES} outline-none`;
  }, [node.type.name, node.attrs.language, editable, t]);
  const position = getPos();
  const parent =
    typeof position === "number" && position >= 0 && position <= state.doc.content.size
      ? state.doc.resolve(position).parent
      : null;
  const child = node.type.name === CODE_SNIPPET;
  const viewModeId = group ? node.attrs.codeId : child ? parent?.attrs.codeId : node.attrs.codeId;
  const viewMode: CodeViewMode = (viewModeId && state.viewModes?.get(viewModeId)) ?? "code";
  const activeFile = child
    ? (state.files?.active.get(parent?.attrs.codeId) ??
      (parent?.type.name === CODE_GROUP
        ? parent.maybeChild(defaultCodeFileIndex(parent))?.attrs.codeId
        : undefined))
    : node.attrs.codeId;
  const isActiveFile = activeFile === node.attrs.codeId;
  useLayoutEffect(() => {
    if (group || !isActiveFile) return;
    const frame = requestAnimationFrame(() => {
      const root = wrapper.current,
        saved = scrolls.get(node.attrs.codeId);
      if (!root?.getBoundingClientRect().height || !saved) return;
      const pre = root.querySelector("pre"),
        viewport = root.querySelector("[data-code-scroll]");
      if (pre) pre.scrollLeft = saved.x;
      if (viewport) viewport.scrollTop = saved.y;
    });
    return () => cancelAnimationFrame(frame);
  }, [group, isActiveFile, node.attrs.codeId, scrolls]);
  const files = group
    ? codeFiles(node.toJSON())
    : [
        {
          id: node.attrs.codeId,
          name: node.attrs.name,
          language: node.attrs.language,
          highlight: node.attrs.highlight,
          fileName: node.attrs.fileName,
          code: node.textContent,
        },
      ];
  const index = activeCodeFile(editor.state, node);
  const file = files[index]!;
  const isMermaid = file.language?.trim().toLowerCase() === "mermaid";
  const display = child ? (parent?.attrs ?? node.attrs) : node.attrs;
  const chrome = readCodeBlockChrome(display.chrome),
    frame = readCodeBlockFrame(display.frame);
  const settings = readCodePresentation(display.presentation);
  const count = getCodeLineCount(node.textContent);
  let groupHeight = 0;
  if (
    child &&
    chrome === "windows" &&
    settings.height === "stable" &&
    parent &&
    parent.childCount > 1
  ) {
    parent.forEach((member) => {
      groupHeight = Math.max(
        groupHeight,
        getCodeLineCount(member.textContent) * settings.lineHeight
      );
    });
  }
  const animateSwitch = editable && group && files.length > 1 && !reduced;
  const { capture, clear } = useCodeMorph(viewport, ghosts, {
    step: file.id ?? index,
    animateTokens: animateSwitch && settings.morph,
    animateHeight: animateSwitch && chrome === "segment",
    milliseconds: settings.duration,
    nativeLineHeight: settings.lineHeight,
  });
  const captureBeforeSwitch = useEffectEvent(capture);
  useLayoutEffect(() => {
    const root = wrapper.current;
    if (!group || !root) return;
    const beforeSwitch = () => captureBeforeSwitch();
    root.addEventListener("code-morph-capture", beforeSwitch);
    return () => root.removeEventListener("code-morph-capture", beforeSwitch);
  }, [group]);
  const reader = (
    <ReadingCodeWidget
      chrome={chrome}
      frame={frame}
      snippets={files}
      presentation={display.presentation}
      showLineNumbers={display.showLineNumbers !== false}
    />
  );
  const select = (selected: number, automatic = false) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const current = editor.state.doc.nodeAt(pos);
    if (!current || current.attrs.codeId !== node.attrs.codeId) return;
    const editingThisBlock = selectedCodeBlock(editor.state)?.pos === pos;
    if (automatic && editingThisBlock && editor.view.hasFocus()) return;
    selectCodeFile(editor, pos, current, selected, !automatic || editingThisBlock);
  };
  const playbackEnabled = editable && group && chrome !== "none" && settings.autoplay;
  const { handlers, control } = useCodePlayback({
    root: wrapper,
    settings,
    index,
    count: files.length,
    enabled: playbackEnabled,
    reduced,
    select,
  });
  const body =
    group || !editable ? (
      <NodeViewContent className="min-w-0" />
    ) : (
      <CodeOverflow
        count={count}
        maxHeight={settings.maxHeight}
        lineHeight={settings.lineHeight}
        allowExpand={chrome !== "none"}
        stableHeight={groupHeight > settings.maxHeight}
        duration={settings.duration}
      >
        <div
          className={`relative isolate flex min-w-0 ${CODE_TEXT_CLASSES}`}
          dir="ltr"
          style={
            groupHeight > 0 ? { minHeight: Math.min(groupHeight, settings.maxHeight) } : undefined
          }
        >
          {settings.focus && <CodeFocusBands highlight={node.attrs.highlight} count={count} />}
          {display.showLineNumbers !== false && (
            <div contentEditable={false} className="relative shrink-0 pe-4">
              <CodeLineNumbers count={count} />
            </div>
          )}
          <NodeViewContent className="focus-within:outline-accent/40 relative min-w-0 flex-1 outline-none focus-within:outline-2 focus-within:outline-offset-2" />
        </div>
      </CodeOverflow>
    );
  const visibleBody =
    editable && isMermaid && viewMode === "preview" ? (
      <>
        <MermaidPreview code={file.code} />
        <div hidden>{body}</div>
      </>
    ) : (
      body
    );
  return (
    <NodeViewWrapper
      ref={wrapper}
      className="min-w-0"
      data-code-block-editor=""
      data-code-file-id={child ? node.attrs.codeId : undefined}
      {...handlers}
    >
      {!child && !editable ? (
        <>
          <div contentEditable={false}>{reader}</div>
          <div hidden>{body}</div>
        </>
      ) : child ? (
        body
      ) : (
        <CodeWidget
          chrome={chrome}
          frame={frame}
          snippets={files}
          selectedIndex={index}
          onSelect={select}
          copyText={file.code}
          presentation={settings}
          playback={control}
        >
          {group ? (
            <div
              ref={viewport}
              data-code-morph-viewport=""
              className="relative min-w-0"
              onScrollCapture={clear}
              onBeforeInputCapture={clear}
              onPointerDownCapture={clear}
              onKeyDownCapture={clear}
            >
              {visibleBody}
              <div
                ref={ghosts}
                contentEditable={false}
                data-code-morph-ghosts=""
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 overflow-hidden whitespace-pre select-none ${CODE_TEXT_CLASSES}`}
              />
            </div>
          ) : (
            visibleBody
          )}
        </CodeWidget>
      )}
    </NodeViewWrapper>
  );
}
