"use client";

import { Button, Description, Input, Label, Popover, TextField, toast } from "@heroui/react";
import { useState } from "react";
import { ArrowRotateRight, Copy, Text } from "@/components/icons/gravity";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import { isNodeSelection } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { useTranslations } from "next-intl";
import { getMediaUpload } from "../storage/media-upload";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";
import { AUDIO_TITLE_LIMIT, audioSource, audioTitle } from "../utils/audio-attributes";

function shouldShow({ editor, state, view, element }: ShouldShowProps) {
  const { selection } = state;
  return (
    editor.isEditable &&
    !view.dragging &&
    isNodeSelection(selection) &&
    (selection.node.type.name === "audio" || selection.node.type.name === "attachment") &&
    Boolean(selection.node.attrs.src) &&
    !getMediaUpload(editor, selection.node.attrs.uploadId) &&
    (view.hasFocus() || element.contains(document.activeElement))
  );
}

export function MediaFileMenu() {
  const t = useTranslations("EditorDraft.media");
  const audio = useTranslations("EditorDraft.audioPlayer");
  const isAudio = useRichTextEditorState(({ editor }) => {
    const { selection } = editor.state;
    return isNodeSelection(selection) && selection.node.type.name === "audio";
  });

  return (
    <BubbleMenu
      pluginKey="media-file-menu"
      shouldShow={shouldShow}
      toolbarProps={{ "aria-label": isAudio ? audio("actions") : t("actions") }}
      options={{ placement: "top-start", shift: { padding: 8 } }}
    >
      {isAudio ? <AudioTitlePopover /> : null}
      <RichTextEditor.CommandButton
        isIconOnly={false}
        aria-label={isAudio ? audio("replace") : t("replace")}
        onCommand={(editor) => {
          const dom = editor.view.nodeDOM(editor.state.selection.from);
          if (dom instanceof HTMLElement)
            dom.querySelector<HTMLInputElement>("input[data-replace-media]")?.click();
        }}
      >
        <ArrowRotateRight aria-hidden="true" />
        {isAudio ? audio("replace") : t("replace")}
      </RichTextEditor.CommandButton>
      {isAudio ? (
        <RichTextEditor.CommandButton
          aria-label={audio("copy")}
          onCommand={(editor) => {
            const { selection } = editor.state;
            if (!isNodeSelection(selection) || selection.node.type.name !== "audio") return;
            const src = audioSource(selection.node.attrs.src);
            if (!src) return;
            const clipboard = navigator.clipboard;
            if (!clipboard) {
              toast.warning(audio("copyFailed"));
              return;
            }
            void clipboard.writeText(new URL(src, window.location.origin).href).then(
              () => toast.success(audio("copied")),
              () => toast.warning(audio("copyFailed"))
            );
          }}
        >
          <Copy aria-hidden="true" />
        </RichTextEditor.CommandButton>
      ) : null}
    </BubbleMenu>
  );
}

function AudioTitlePopover() {
  const t = useTranslations("EditorDraft.audioPlayer");
  const { editor } = useRichTextEditor();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState<ProseMirrorNode | null>(null);

  return (
    <Popover
      isOpen={target !== null}
      onOpenChange={(open) => {
        const selection = editor?.state.selection;
        if (
          !open ||
          !selection ||
          !isNodeSelection(selection) ||
          selection.node.type.name !== "audio"
        ) {
          setTarget(null);
          return;
        }

        setTarget(selection.node);
        setTitle(audioTitle(selection.node.attrs.title));
      }}
    >
      <Button aria-label={t("editTitle")} size="sm" variant="ghost">
        <Text aria-hidden="true" />
        {t("title")}
      </Button>
      <Popover.Content className="w-64 max-w-[calc(100dvw-1rem)]" placement="top">
        <Popover.Dialog aria-label={t("editTitle")}>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!editor?.isEditable) return;
              const { selection, tr } = editor.state;
              if (!isNodeSelection(selection) || selection.node !== target) {
                setTarget(null);
                return;
              }
              const nextTitle = audioTitle(title);
              if (nextTitle !== selection.node.attrs.title) {
                editor.view.dispatch(tr.setNodeAttribute(selection.from, "title", nextTitle));
              }
              setTarget(null);
            }}
          >
            <TextField name="audio-title" value={title} onChange={setTitle}>
              <Label>{t("title")}</Label>
              <Input autoFocus maxLength={AUDIO_TITLE_LIMIT} />
              <Description>{t("titleHelp")}</Description>
            </TextField>
            <Button className="self-end" size="sm" type="submit">
              {t("apply")}
            </Button>
          </form>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
