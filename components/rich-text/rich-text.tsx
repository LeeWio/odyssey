"use client";

import {
  RichTextEditor,
  type RichTextEditorValueChangeDetails,
} from "@heroui-pro/react/rich-text-editor";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { selectRichTextState } from "@/lib/features";
import { useAppSelector } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { FixedToolbar } from "./toolbar/fixed-toolbar";
import { SuggestionToolbar } from "./toolbar/suggestion-toolbar";
import { createExtensionKit } from "./extensions/extension-kit";
import { normalizeRichTextDocument } from "./utils/document-normalizer";
import { CodeBlockMenu } from "./extensions/code-block/menu/code-block-menu";
import { CalloutMenu } from "./extensions/callout/menu/callout-menu";
import { DetailsMenu } from "./extensions/details/menu/details-menu";
import { MediaFileMenu } from "./extensions/media/menu/media-file-menu";
import { ColumnsMenu } from "./extensions/multi-column/menu/columns-menu";
import { YoutubeMenu } from "./extensions/media/menu/youtube-menu";
import { ImageMenu } from "./extensions/image/menu/image-menu";
import { LinkMenu } from "./extensions/link/menu/link-menu";
import { MathMenu } from "./extensions/mathematics/menu";
import { TableResizeFeedback } from "./extensions/table/components/table-resize-feedback";
import { TableFeedback } from "./extensions/table/components/table-feedback";
import { TableMenu } from "./extensions/table/menu/table-menu";
import { TextMenu } from "./menus/text-menu/text-menu";
import { RichTextTableOfContents } from "./extensions/table-of-contents/components/floating-outline";
import { EditorOutlineMenu } from "./extensions/table-of-contents/menu/editor-outline-menu";
import { EditorFooter } from "./editor-footer";
import { ContentItemMenu } from "./menus/content-item-menu";
import { MediaInsertDialog } from "./extensions/media/components/media-insert-dialog";
import { clearMediaUploads } from "./extensions/media";
import { RICH_TEXT_PROSE_CLASS_NAME } from "./prose";
import { EmptyLineMenu } from "./toolbar/empty-line-menu";

export interface RichTextProps {
  /** Initial JSON document for uncontrolled editors. */
  content?: JSONContent;
  /** Controlled JSON document. When provided, it takes precedence over content. */
  value?: JSONContent;
  isDisabled?: boolean;
  onContentError?: (error: Error) => void;
  onReady?: (editor: Editor) => void;
  onUpdate?: (editor: Editor) => void;
  onValueChange?: (value: JSONContent, details: RichTextEditorValueChangeDetails) => void;
  showTableOfContents?: boolean;
}

export function RichText({
  content,
  value,
  isDisabled = false,
  onContentError,
  onReady,
  onUpdate,
  onValueChange,
  showTableOfContents = false,
}: RichTextProps) {
  const { initialValue, isReadOnly } = useAppSelector(selectRichTextState);
  const t = useTranslations("EditorDraft");
  // Fresh extension instances per editor mount — do not share configured extensions.
  const extensions = useMemo(() => createExtensionKit(), []);

  const normalizedValue = useMemo(
    () => (value ? normalizeRichTextDocument(value) : undefined),
    [value]
  );
  const defaultValue = useMemo(() => {
    if (value !== undefined) return undefined;
    const initialDocument = content ?? initialValue;
    return initialDocument ? normalizeRichTextDocument(initialDocument) : undefined;
  }, [content, initialValue, value]);

  return (
    <RichTextEditor
      aria-label={t("articleBody")}
      placeholder={t("bodyPlaceholder")}
      extensions={extensions}
      value={normalizedValue}
      onValueChange={onValueChange}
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
            <EmptyLineMenu />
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
            className={cn(
              "[&_.ProseMirror-selectednode]:outline-accent/40 min-h-0 flex-1 scrollbar-none overflow-y-auto outline-none focus:outline-none [&_.ProseMirror-selectednode]:rounded-md [&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-offset-2 [&_.ProseMirror.resize-cursor]:cursor-col-resize",
              "touch-pan-y overscroll-contain pb-[env(safe-area-inset-bottom)]",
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
