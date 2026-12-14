"use client";

import { RichTextEditor, type RichTextEditorProps } from "@heroui-pro/react/rich-text-editor";
import type { Editor, EditorOptions, JSONContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { EditorShell } from "./editor-shell";
import { createExtensionKit } from "./extensions/editor-kit";
import { clearMediaUploads } from "./extensions/media";
import { EDITOR_PROSE_CLASS_NAME } from "./prose";
import { normalizeRichTextDocument } from "./utils/document-normalizer";

const editorProps = {
  attributes: {
    class: cn(
      EDITOR_PROSE_CLASS_NAME,
      // Keep a gutter for the block drag handle on narrow screens.
      "mx-auto min-h-full w-[calc(100%-2.5rem)] max-w-3xl [&.resize-cursor]:cursor-col-resize",
      // Allow the final line to scroll above the keyboard by the requested scroll margin.
      "[&[contenteditable=true]]:after:block [&[contenteditable=true]]:after:h-14",
      "[&[contenteditable=true]_[data-youtube-video]_iframe]:pointer-events-none",
      // Only the sole empty paragraph should show the article placeholder.
      "[&_.is-empty:not(.ProseMirror>p:only-child)]:before:content-none!"
    ),
  },
  scrollThreshold: { top: 8, bottom: 24, left: 0, right: 0 },
  scrollMargin: { top: 16, bottom: 56, left: 5, right: 5 },
} satisfies EditorOptions["editorProps"];

export interface RichTextProps extends Pick<
  RichTextEditorProps,
  "value" | "onValueChange" | "isDisabled" | "isReadOnly"
> {
  /** Initial document for uncontrolled editors. A controlled value takes precedence. */
  content?: JSONContent;
  onContentError?: (error: Error) => void;
  onReady?: (editor: Editor) => void;
  onUpdate?: (editor: Editor) => void;
  showTableOfContents?: boolean;
}

export function RichText({
  content,
  value,
  isDisabled,
  isReadOnly = false,
  onContentError,
  onReady,
  onUpdate,
  onValueChange,
  showTableOfContents = false,
}: RichTextProps) {
  const t = useTranslations("EditorDraft");
  const [extensions] = useState(() => createExtensionKit());
  const source = value ?? content;
  const normalized = useMemo(() => source && normalizeRichTextDocument(source), [source]);
  const documentProps = value === undefined ? { defaultValue: normalized } : { value: normalized };

  return (
    <RichTextEditor
      aria-label={t("articleBody")}
      placeholder={t("bodyPlaceholder")}
      className="flex h-full flex-col"
      extensions={extensions}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      {...documentProps}
      onValueChange={onValueChange}
      editorOptions={{
        editorProps,
        autofocus: !isReadOnly,
        enableContentCheck: true,
        onCreate: ({ editor }) => onReady?.(editor),
        onContentError: ({ error }) => onContentError?.(error),
        onUnmount: ({ editor }) => clearMediaUploads(editor),
        onUpdate: ({ editor, transaction, appendedTransactions }) => {
          // HeroUI also calls setEditable on mount and mode changes.
          if (transaction.docChanged || appendedTransactions.some((tr) => tr.docChanged)) {
            onUpdate?.(editor);
          }
        },
      }}
    >
      <EditorShell showTableOfContents={showTableOfContents} />
    </RichTextEditor>
  );
}
