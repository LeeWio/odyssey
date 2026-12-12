"use client";

import { TrashBin } from "@/components/icons/gravity";
import { Button } from "@heroui/react";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import { isNodeSelection, type Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { YoutubeLinkField } from "../components/youtube-link-field";
import { canEmbedYoutubeUrl } from "../utils/youtube-url";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";

function selectedVideo(editor: Editor) {
  const { selection } = editor.state;
  return isNodeSelection(selection) && selection.node.type.name === "youtube" ? selection : null;
}

function shouldShow({ editor, element, view }: ShouldShowProps) {
  return (
    editor.isEditable &&
    !view.dragging &&
    Boolean(selectedVideo(editor)) &&
    (view.hasFocus() || element.contains(document.activeElement))
  );
}

function YoutubeLinkEditor({ editor, initialUrl }: { editor: Editor; initialUrl: string }) {
  const t = useTranslations("EditorDraft.video");
  const [url, setUrl] = useState(initialUrl);
  const trimmed = url.trim();
  const canApply = trimmed !== initialUrl && canEmbedYoutubeUrl(trimmed);

  return (
    <form
      aria-label={t("edit")}
      className="flex w-76 max-w-[calc(100dvw-2rem)] flex-col gap-3 p-2"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          setUrl(initialUrl);
          editor.commands.focus();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (canApply && selectedVideo(editor))
          editor.chain().focus().updateAttributes("youtube", { src: trimmed }).run();
      }}
    >
      <YoutubeLinkField value={url} onChange={setUrl} />
      <div className="flex items-center justify-between gap-2">
        <RichTextEditor.CommandButton
          aria-label={t("remove")}
          tooltip={t("remove")}
          onCommand={(current) =>
            Boolean(selectedVideo(current)) && current.chain().focus().deleteSelection().run()
          }
        >
          <TrashBin aria-hidden="true" />
        </RichTextEditor.CommandButton>
        <Button isDisabled={!canApply} type="submit" size="sm">
          {t("apply")}
        </Button>
      </div>
    </form>
  );
}

export function YoutubeMenu() {
  const t = useTranslations("EditorDraft.video");
  const { editor } = useRichTextEditor();
  const target = useRichTextEditorState(({ editor }) => {
    const selected = selectedVideo(editor);
    return selected ? { pos: selected.from, url: String(selected.node.attrs.src ?? "") } : null;
  });
  if (!editor) return null;
  return (
    <BubbleMenu
      pluginKey="youtube-menu"
      className="bg-[var(--glass-pinned-surface,var(--overlay))]"
      toolbarProps={{ "aria-label": t("edit") }}
      shouldShow={shouldShow}
      options={{
        placement: "top-start",
        flip: { padding: 8 },
        shift: { padding: 8, crossAxis: true },
      }}
    >
      {target && (
        <YoutubeLinkEditor
          key={`${target.pos}:${target.url}`}
          initialUrl={target.url}
          editor={editor}
        />
      )}
    </BubbleMenu>
  );
}
