"use client";

import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { selectRichTextState } from "@/lib/features";
import { useAppSelector } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { FixedToolbar } from "./toolbar/fixed-toolbar";
import { SuggestionToolbar } from "./toolbar/suggestion-toolbar";
import { createExtensionKit } from "./extensions/extension-kit";
import { normalizeRichTextDocument } from "./utils/document-normalizer";
import { CodeBlockMenu } from "./menus/code-block-menu/code-block-menu";
import { CalloutMenu } from "./menus/callout-menu";
import { DetailsMenu } from "./menus/details-menu";
import { MediaFileMenu } from "./menus/media-file-menu";
import { ColumnsMenu } from "./menus/columns-menu/columns-menu";
import { YoutubeMenu } from "./menus/youtube-menu";
import { ImageMenu } from "./menus/image-menu/image-menu";
import { LinkMenu } from "./menus/link-menu/link-menu";
import { MathMenu } from "./menus/math-menu";
import { TableResizeFeedback } from "./menus/table-menu/table-resize-feedback";
import { TableFeedback } from "./menus/table-menu/table-feedback";
import { TableMenu } from "./menus/table-menu/table-menu";
import { TextMenu } from "./menus/text-menu/text-menu";
import { EditorOutlineMenu, RichTextTableOfContents } from "./table-of-contents";
import { EditorFooter } from "./editor-footer";
import { ContentItemMenu } from "./menus/content-item-menu";
import { MediaInsertDialog } from "./media-insert-dialog";
import { clearMediaUploads } from "./extensions/media";
import { RICH_TEXT_PROSE_CLASS_NAME } from "./prose";

export interface RichTextProps {
  content?: JSONContent;
  isDisabled?: boolean;
  onContentError?: (error: Error) => void;
  onReady?: (editor: Editor) => void;
  onUpdate?: (editor: Editor) => void;
  showTableOfContents?: boolean;
}

export function RichText({
  content,
  isDisabled = false,
  onContentError,
  onReady,
  onUpdate,
  showTableOfContents = false,
}: RichTextProps) {
  const { initialValue, isReadOnly } = useAppSelector(selectRichTextState);
  const scrollContainerId = useId();
  const t = useTranslations("EditorDraft");
  // Fresh extension instances per editor mount — do not share configured extensions.
  const extensions = useMemo(
    () =>
      createExtensionKit(
        showTableOfContents
          ? {
              tableOfContents: {
                scrollParent: () => document.getElementById(scrollContainerId) ?? window,
              },
            }
          : undefined
      ),
    [scrollContainerId, showTableOfContents]
  );

  const defaultValue = useMemo(() => {
    const value = content || initialValue;
    return value ? normalizeRichTextDocument(value) : undefined;
  }, [content, initialValue]);

  return (
    <RichTextEditor
      aria-label={t("articleBody")}
      placeholder={t("bodyPlaceholder")}
      extensions={extensions}
      editorOptions={{
        editorProps: {
          attributes: {
            // Tiptap also decorates empty blocks inside a document that already has content.
            class: cn(
              RICH_TEXT_PROSE_CLASS_NAME,
              "[&_.is-empty:not(.ProseMirror>p:only-child)]:before:content-none!"
            ),
          },
          scrollThreshold: { top: 8, bottom: 24, left: 0, right: 0 },
          scrollMargin: { top: 16, bottom: 56, left: 5, right: 5 },
        },
        // HeroUI RichTextEditor already forces immediatelyRender/shouldRerenderOnTransaction
        // to false for Next.js SSR (see @heroui-pro rich-text-editor + Tiptap React install guide).
        autofocus: !isReadOnly,
        enableContentCheck: true,
        onCreate: ({ editor }) => {
          onReady?.(editor);
        },
        onContentError: ({ error }) => {
          onContentError?.(error);
        },
        onUnmount: ({ editor }) => {
          clearMediaUploads(editor);
        },
        onUpdate: ({ editor }) => {
          onUpdate?.(editor);
        },
      }}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      defaultValue={defaultValue}
      className="flex h-full w-full flex-col overflow-hidden"
    >
      <RichTextEditor.Shell className="relative flex h-full flex-1 flex-col overflow-hidden border-none bg-transparent">
        {!isReadOnly ? (
          <>
            <FixedToolbar />
            <TextMenu />
            <CalloutMenu />
            <DetailsMenu />
            <MediaFileMenu />
            <LinkMenu />
            <ImageMenu />
            <YoutubeMenu />
            <TableMenu />
            <MathMenu />
            <CodeBlockMenu />
            <ColumnsMenu />
            <ContentItemMenu />
            <MediaInsertDialog />
          </>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col">
          <RichTextEditor.Content
            id={scrollContainerId}
            className={cn(
              "[&_.ProseMirror-selectednode]:outline-accent/40 min-h-0 flex-1 scrollbar-none overflow-y-auto outline-none focus:outline-none [&_.ProseMirror-selectednode]:rounded-md [&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-offset-2 [&_.ProseMirror.resize-cursor]:cursor-col-resize",
              !isReadOnly &&
                "[&_.ProseMirror]:pl-9! [&_.ProseMirror_.tableWrapper]:mx-[18px] [&_.ProseMirror_.tableWrapper]:my-[18px] [&_.ProseMirror[contenteditable=true]_[data-youtube-video]_iframe]:pointer-events-none"
            )}
          />
        </div>
        {showTableOfContents && isReadOnly && (
          <RichTextTableOfContents
            maxHeadingLevel={2}
            position="container"
            scrollMode="editor"
            triggerMode="press"
            updateLocationHash={false}
          />
        )}
        {!isReadOnly ? (
          <>
            <SuggestionToolbar />
            <TableFeedback />
            <TableResizeFeedback />
            <EditorFooter>{showTableOfContents && <EditorOutlineMenu />}</EditorFooter>
          </>
        ) : null}
      </RichTextEditor.Shell>
    </RichTextEditor>
  );
}
