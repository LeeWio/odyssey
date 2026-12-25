"use client";

import {
  Button,
  Description,
  Dropdown,
  Input,
  Label,
  Modal,
  Popover,
  Slider,
  TextField,
  toast,
} from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import {
  ArrowsExpand,
  ArrowDownToLine,
  ArrowRotateRight,
  ArrowUpRightFromSquare,
  Copy,
  Ellipsis,
  Picture,
  Text,
  TextAlignCenter,
  TextAlignLeft,
  TextAlignRight,
  TrashBin,
} from "@/components/icons/gravity";
import { useTranslations } from "next-intl";
import { isNodeSelection } from "@tiptap/core";
import NextImage from "next/image";
import { useCallback, useState } from "react";

import {
  IMAGE_MAX_WIDTH_PERCENT,
  IMAGE_MIN_WIDTH_PERCENT,
  IMAGE_WIDTH_STEP,
  normalizeImageAlignment,
  normalizeImageWidthPercent,
  type ImageAlignment,
} from "../utils/attributes";
import { ACCEPTED_IMAGE_TYPES } from "../../media/storage/media-upload";
import { ImageAdjustment } from "./image-adjustment";
import {
  beginImageReplacement,
  finishImageReplacement,
  selectedImageIsReplacing,
} from "../plugins/image-replacement";
import { useImageReplacement } from "../hooks/use-image-replacement";
import type { ShouldShowProps } from "../../../menus/types";
import { BubbleMenu } from "../../../menus/bubble-menu";

interface ImagePreview {
  alt: string;
  src: string;
}

export function ImageMenu() {
  const [preview, setPreview] = useState<ImagePreview | null>(null);
  const t = useTranslations("EditorDraft.imageMenu");
  const { editor, isReadOnly } = useRichTextEditor();
  const [editing, setEditing] = useState<{ src: string; id: symbol } | null>(null);
  const { inputRef, openPicker, selectFile, replaceFile } = useImageReplacement(editor);
  const replacing = useRichTextEditorState(({ editor }) => selectedImageIsReplacing(editor.state));
  const imageAttributes = useRichTextEditorState((state) => state.editor.getAttributes("image"));
  const hasSource = Boolean(imageAttributes?.src);
  const alt = typeof imageAttributes?.alt === "string" ? imageAttributes.alt : "";
  const caption = typeof imageAttributes?.caption === "string" ? imageAttributes.caption : "";
  const widthPercent = normalizeImageWidthPercent(imageAttributes?.widthPercent);
  const alignment = normalizeImageAlignment(imageAttributes?.alignment);

  const shouldShow = useCallback(
    ({ editor: currentEditor, state }: ShouldShowProps) => {
      if (isReadOnly || !currentEditor.isEditable || currentEditor.view.dragging) {
        return false;
      }

      const { selection } = state;

      return isNodeSelection(selection) && selection.node.type.name === "image";
    },
    [isReadOnly]
  );

  const updateImageAttributes = useCallback(
    (attributes: {
      alignment?: ImageAlignment;
      alt?: string;
      caption?: string;
      widthPercent?: number;
    }) => {
      if (!editor) return;
      const { selection, tr } = editor.state;
      if (!isNodeSelection(selection) || selection.node.type.name !== "image") return;
      for (const [key, value] of Object.entries(attributes)) {
        if (selection.node.attrs[key] !== value) tr.setNodeAttribute(selection.from, key, value);
      }
      if (tr.docChanged) editor.view.dispatch(tr);
    },
    [editor]
  );

  return (
    <>
      <BubbleMenu
        toolbarProps={{ "aria-label": t("actions") }}
        pluginKey="image-menu"
        shouldShow={shouldShow}
        options={{ placement: "top", flip: true, shift: { padding: 8, crossAxis: true } }}
      >
        <RichTextEditor.ToolbarGroup aria-label={t("actions")}>
          <Popover>
            <Button aria-label={t("widthValue", { width: widthPercent })} size="sm" variant="ghost">
              <Picture aria-hidden="true" className="max-[380px]:hidden" />
              {widthPercent}%
            </Button>
            <Popover.Content className="w-64" placement="top">
              <Popover.Dialog className="flex flex-col gap-3">
                <Popover.Arrow />
                <Slider
                  maxValue={IMAGE_MAX_WIDTH_PERCENT}
                  minValue={IMAGE_MIN_WIDTH_PERCENT}
                  step={IMAGE_WIDTH_STEP}
                  value={widthPercent}
                  onChange={(value) => {
                    const nextValue = Array.isArray(value) ? value[0] : value;
                    updateImageAttributes({
                      widthPercent: normalizeImageWidthPercent(nextValue),
                    });
                  }}
                >
                  <Label>{t("width")}</Label>
                  <Slider.Output>{({ state }) => `${state.values[0]}%`}</Slider.Output>
                  <Slider.Track>
                    <Slider.Fill />
                    <Slider.Thumb />
                  </Slider.Track>
                </Slider>
              </Popover.Dialog>
            </Popover.Content>
          </Popover>

          <Segment
            aria-label={t("alignment")}
            selectedKey={alignment}
            size="sm"
            variant="ghost"
            onSelectionChange={(key) => {
              updateImageAttributes({ alignment: normalizeImageAlignment(key) });
            }}
          >
            <Segment.Item aria-label={t("left")} id="left">
              <TextAlignLeft aria-hidden="true" />
            </Segment.Item>
            <Segment.Item aria-label={t("center")} id="center">
              <TextAlignCenter aria-hidden="true" />
            </Segment.Item>
            <Segment.Item aria-label={t("right")} id="right">
              <TextAlignRight aria-hidden="true" />
            </Segment.Item>
          </Segment>

          <RichTextEditor.ToolbarSeparator orientation="vertical" className="max-[380px]:hidden" />

          <Popover>
            <Button isIconOnly aria-label={t("description")} size="sm" variant="ghost">
              <Text aria-hidden="true" />
            </Button>
            <Popover.Content className="w-72" placement="top">
              <Popover.Dialog className="flex flex-col gap-3">
                <Popover.Arrow />
                <TextField isRequired isInvalid={!alt.trim()} name="image-alt-text">
                  <Label>{t("alt")}</Label>
                  <Input
                    autoFocus
                    value={alt}
                    variant="secondary"
                    onChange={(event) => updateImageAttributes({ alt: event.target.value })}
                  />
                  <Description>{t("altHelp")}</Description>
                </TextField>
                <TextField name="image-caption">
                  <Label>{t("caption")}</Label>
                  <Input
                    value={caption}
                    variant="secondary"
                    onChange={(event) => updateImageAttributes({ caption: event.target.value })}
                  />
                  <Description>{t("captionHelp")}</Description>
                </TextField>
              </Popover.Dialog>
            </Popover.Content>
          </Popover>

          <RichTextEditor.CommandButton
            aria-label={t(replacing ? "replacing" : "replace")}
            tooltip={t(replacing ? "replacing" : "replace")}
            isDisabled={Boolean(replacing)}
            onCommand={openPicker}
          >
            <ArrowRotateRight
              aria-hidden="true"
              className={replacing ? "motion-safe:animate-spin" : undefined}
            />
          </RichTextEditor.CommandButton>
          <Dropdown>
            <Button isIconOnly size="sm" variant="ghost" aria-label={t("more")}>
              <Ellipsis aria-hidden="true" />
            </Button>
            <Dropdown.Popover placement="bottom end">
              <Dropdown.Menu
                disabledKeys={
                  hasSource
                    ? replacing
                      ? ["adjust"]
                      : []
                    : ["adjust", "preview", "original", "copy", "download"]
                }
                aria-label={t("more")}
                onAction={async (key) => {
                  if (!editor) return;
                  const { selection } = editor.state;
                  if (!isNodeSelection(selection) || selection.node.type.name !== "image") return;
                  const { src, alt } = selection.node.attrs;
                  switch (key) {
                    case "adjust": {
                      const id = beginImageReplacement(editor);
                      if (id) setEditing({ src, id });
                      break;
                    }
                    case "preview":
                      setPreview({ src, alt });
                      break;
                    case "original":
                      window.open(src, "_blank", "noopener,noreferrer");
                      break;
                    case "download": {
                      const link = document.createElement("a");
                      link.href = src;
                      link.download = alt || "image";
                      link.rel = "noopener noreferrer";
                      link.target = "_blank";
                      link.click();
                      break;
                    }
                    case "copy":
                      try {
                        await navigator.clipboard.writeText(src);
                        toast.success(t("copied"));
                      } catch {
                        toast.danger(t("copyFailed"));
                      }
                      break;
                    case "delete":
                      editor.chain().focus().deleteSelection().run();
                      break;
                  }
                }}
              >
                <Dropdown.Item id="preview" textValue={t("fullScreen")}>
                  <ArrowsExpand aria-hidden="true" />
                  <Label>{t("fullScreen")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="adjust" textValue={t("adjust")}>
                  <Picture aria-hidden="true" />
                  <Label>{t("adjust")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="original" textValue={t("original")}>
                  <ArrowUpRightFromSquare aria-hidden="true" />
                  <Label>{t("original")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="download" textValue={t("download")}>
                  <ArrowDownToLine aria-hidden="true" />
                  <Label>{t("download")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="copy" textValue={t("copy")}>
                  <Copy aria-hidden="true" />
                  <Label>{t("copy")}</Label>
                </Dropdown.Item>
                <Dropdown.Item id="delete" variant="danger" textValue={t("delete")}>
                  <TrashBin aria-hidden="true" />
                  <Label>{t("delete")}</Label>
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </RichTextEditor.ToolbarGroup>
      </BubbleMenu>
      {editing && editor && (
        <ImageAdjustment
          src={editing.src}
          finish={(file) => {
            if (file) void replaceFile(editing.id, file);
            else finishImageReplacement(editor, editing.id);
            setEditing(null);
          }}
        />
      )}
      <input
        hidden
        ref={inputRef}
        type="file"
        accept={[...ACCEPTED_IMAGE_TYPES].join(",")}
        onChange={selectFile}
      />

      <Modal.Backdrop
        isOpen={preview !== null}
        variant="blur"
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreview(null);
        }}
      >
        <Modal.Container size="full">
          <Modal.Dialog aria-label={t("preview")}>
            <Modal.CloseTrigger />
            <Modal.Body className="relative">
              {preview && (
                <NextImage
                  fill
                  priority
                  alt={preview.alt || t("selected")}
                  className="object-contain"
                  sizes="100vw"
                  src={preview.src}
                  unoptimized
                />
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
