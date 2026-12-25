import type { Editor } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import {
  codeFilesKey,
  deferredCodeSelection,
  newCodeId,
  type CodeViewMode,
} from "../storage/code-editing-state";
import { CODE_GROUP, CODE_SNIPPET, defaultCodeFileIndex } from "../utils/code-model";
import { compactCodePresentation, readCodePresentation } from "../utils/code-presentation";

type Target = { pos: number; node: Node };

export function selectedCodeBlock(state: EditorState): Target | null {
  const { selection } = state;
  if (selection instanceof NodeSelection) {
    const node = selection.node;
    if (node.type.name === CODE_GROUP || node.type.name === "codeBlock") {
      return { pos: selection.from, node };
    }
  }
  if (!(selection instanceof TextSelection) || !selection.$from.sameParent(selection.$to))
    return null;
  const { $from } = selection;
  if ($from.parent.type.name === "codeBlock") return { pos: $from.before(), node: $from.parent };
  if ($from.parent.type.name === CODE_SNIPPET && $from.depth > 1) {
    const depth = $from.depth - 1;
    const node = $from.node(depth);
    if (node.type.name === CODE_GROUP) return { pos: $from.before(depth), node };
  }
  return null;
}

export function activeCodeFile(state: EditorState, node: Node) {
  if (node.type.name !== CODE_GROUP) return 0;
  const active = codeFilesKey.getState(state)?.active.get(node.attrs.codeId);
  for (let index = 0; index < node.childCount; index++) {
    if (node.child(index).attrs.codeId === active) return index;
  }
  return defaultCodeFileIndex(node);
}

function fileAt(current: Target, selected: number) {
  if (current.node.type.name !== CODE_GROUP) return current;
  let pos = current.pos + 1;
  for (let i = 0; i < selected; i++) pos += current.node.child(i).nodeSize;
  return { pos, node: current.node.child(selected) };
}

export function selectCodeFile(
  editor: Editor,
  pos: number,
  current: Node,
  selected: number,
  moveCaret = true
) {
  if (
    editor.isDestroyed ||
    !editor.isEditable ||
    current.type.name !== CODE_GROUP ||
    selected < 0 ||
    selected >= current.childCount
  )
    return;
  const activeIndex = activeCodeFile(editor.state, current);
  if (selected === activeIndex) return;
  const activeId = current.child(activeIndex).attrs.codeId;
  const scrolls = (editor.storage.codeEditing as { scrolls: Map<string, { x: number; y: number }> })
    .scrolls;
  const root = editor.view.nodeDOM(pos);
  const visibleFile = Array.from(
    root instanceof HTMLElement ? root.querySelectorAll<HTMLElement>("[data-code-file-id]") : []
  ).find((element) => element.getBoundingClientRect().height > 0);
  const visiblePre = visibleFile?.querySelector("pre"),
    visibleViewport = visibleFile?.querySelector("[data-code-scroll]");
  if (visibleFile && visiblePre && visibleViewport)
    scrolls.set(visibleFile.dataset.codeFileId!, {
      x: visiblePre.scrollLeft,
      y: visibleViewport.scrollTop,
    });
  if (root instanceof HTMLElement) {
    const wrapper = root.matches("[data-code-block-editor]")
      ? root
      : root.querySelector("[data-code-block-editor]");
    wrapper?.dispatchEvent(new Event("code-morph-capture"));
  }
  const target = fileAt({ pos, node: current }, selected);
  const cursor = codeFilesKey.getState(editor.state)?.cursors.get(target.node.attrs.codeId);
  let remember: { id: string; anchor: number; head: number } | undefined;
  const domSelection = editor.view.dom.ownerDocument.getSelection();
  if (
    domSelection?.anchorNode &&
    domSelection.focusNode &&
    editor.view.dom.contains(domSelection.anchorNode) &&
    editor.view.dom.contains(domSelection.focusNode)
  ) {
    try {
      const anchor = editor.state.doc.resolve(
        editor.view.posAtDOM(domSelection.anchorNode, domSelection.anchorOffset)
      );
      const head = editor.state.doc.resolve(
        editor.view.posAtDOM(domSelection.focusNode, domSelection.focusOffset)
      );
      if (anchor.parent.attrs.codeId === activeId && anchor.sameParent(head))
        remember = {
          id: anchor.parent.attrs.codeId,
          anchor: anchor.parentOffset,
          head: head.parentOffset,
        };
    } catch {
      /* The previous file may already have been removed. */
    }
  }
  const tr = editor.state.tr
    .setMeta(codeFilesKey, {
      group: current.attrs.codeId,
      file: target.node.attrs.codeId,
      remember,
    })
    .setMeta("addToHistory", false);
  if (moveCaret) {
    tr.setSelection(
      TextSelection.create(
        tr.doc,
        target.pos + 1 + Math.min(cursor?.anchor ?? 0, target.node.content.size),
        target.pos + 1 + Math.min(cursor?.head ?? 0, target.node.content.size)
      )
    );
    if (!editor.view.hasFocus()) {
      deferredCodeSelection.set(editor.view, target.node.attrs.codeId);
    }
  }
  editor.view.dispatch(tr);
}

export function codeBlockActions(editor: Editor, { pos, node }: Target, index: number) {
  const group = node.type.name === CODE_GROUP;
  const file = fileAt({ pos, node }, index).node;
  const settings = readCodePresentation(node.attrs.presentation);
  const live = () => {
    if (editor.isDestroyed || !editor.isEditable) return null;
    const current = selectedCodeBlock(editor.state);
    if (!current || current.pos !== pos || current.node.attrs.codeId !== node.attrs.codeId)
      return null;
    if (
      group &&
      (activeCodeFile(editor.state, current.node) !== index ||
        current.node.child(index).attrs.codeId !== file.attrs.codeId)
    )
      return null;
    return current;
  };
  const dispatchAction = (tr: Transaction) => {
    editor.view.dispatch(closeHistory(tr));
    editor.view.dispatch(closeHistory(editor.state.tr));
  };
  return {
    viewMode: (mode: CodeViewMode) => {
      const current = live();
      if (!current) return;
      editor.view.dispatch(
        editor.state.tr
          .setMeta("code-view-mode", { id: current.node.attrs.codeId, mode })
          .setMeta("addToHistory", false)
      );
    },
    select: (selected: number) => {
      const current = live();
      if (current) selectCodeFile(editor, current.pos, current.node, selected);
    },
    display: (attrs: Record<string, unknown>) => {
      const current = live();
      if (current)
        dispatchAction(
          editor.state.tr.setNodeMarkup(current.pos, undefined, {
            ...current.node.attrs,
            ...attrs,
          })
        );
    },
    metadata: (attrs: Record<string, unknown>) => {
      const current = live();
      if (!current) return;
      const target = fileAt(current, index);
      const next = { ...target.node.attrs, ...attrs };
      const tr = editor.state.tr.setNodeMarkup(target.pos, undefined, next);
      if (Object.hasOwn(attrs, "language"))
        tr.setMeta("code-view-mode", { id: target.node.attrs.codeId, mode: "code" });
      dispatchAction(tr);
    },
    focusLines: (highlight: string) => {
      const current = live();
      if (!current) return;
      const target = fileAt(current, index);
      const presentation = compactCodePresentation({ ...settings, focus: true });
      const tr = editor.state.tr.setNodeMarkup(target.pos, undefined, {
        ...target.node.attrs,
        highlight: highlight || null,
        ...(!group && highlight && { presentation }),
      });
      if (group && highlight && !settings.focus) {
        tr.setNodeMarkup(current.pos, undefined, { ...current.node.attrs, presentation });
      }
      dispatchAction(tr);
    },
    file: (
      action: "add" | "duplicate" | "remove" | "left" | "right",
      name: string | undefined,
      copyName: string
    ) => {
      const current = live();
      if (!current) return;
      const target = fileAt(current, index);
      const children = group
        ? Array.from({ length: current.node.childCount }, (_, i) => current.node.child(i))
        : [
            editor.schema.nodes[CODE_SNIPPET]!.create(
              {
                codeId: current.node.attrs.codeId,
                language: current.node.attrs.language,
                name: current.node.attrs.name,
                fileName: current.node.attrs.fileName,
                highlight: current.node.attrs.highlight,
              },
              current.node.content
            ),
          ];
      const defaultFile = children[Math.min(settings.defaultStep, children.length - 1)];
      let next = index;
      if (action === "add" || action === "duplicate") {
        const added = editor.schema.nodes[CODE_SNIPPET]!.create(
          {
            codeId: newCodeId(),
            name: name ?? copyName,
            language: action === "duplicate" ? target.node.attrs.language : null,
            fileName: action === "duplicate" ? target.node.attrs.fileName : null,
            highlight: action === "duplicate" ? target.node.attrs.highlight : null,
          },
          action === "duplicate" ? target.node.content : undefined
        );
        children.splice(index + 1, 0, added);
        next = index + 1;
      }
      if (action === "remove") {
        if (children.length === 1) return;
        children.splice(index, 1);
        next = Math.max(0, index - 1);
      }
      if (action === "left" || action === "right") {
        next = index + (action === "left" ? -1 : 1);
        if (next < 0 || next >= children.length) return;
        [children[index], children[next]] = [children[next]!, children[index]!];
      }
      const groupId = group ? current.node.attrs.codeId : newCodeId();
      const replacement = editor.schema.nodes[CODE_GROUP]!.create(
        {
          ...current.node.attrs,
          codeId: groupId,
          presentation: compactCodePresentation({
            ...settings,
            defaultStep: Math.max(0, children.indexOf(defaultFile!)),
          }),
        },
        children
      );
      const tr = editor.state.tr.replaceWith(
        current.pos,
        current.pos + current.node.nodeSize,
        replacement
      );
      let offset = current.pos + 2;
      for (let i = 0; i < next; i++) offset += children[i]!.nodeSize;
      const remembered = codeFilesKey
        .getState(editor.state)
        ?.cursors.get(children[next]!.attrs.codeId);
      tr.setSelection(
        TextSelection.create(
          tr.doc,
          offset + Math.min(remembered?.head ?? 0, children[next]!.content.size)
        )
      ).setMeta(codeFilesKey, { group: groupId, file: children[next]!.attrs.codeId });
      dispatchAction(tr);
      const fileId = children[next]!.attrs.codeId;
      requestAnimationFrame(() => {
        if (
          !editor.isDestroyed &&
          editor.isEditable &&
          editor.state.selection.$head.parent.attrs.codeId === fileId
        )
          editor.view.focus();
      });
    },
  };
}
