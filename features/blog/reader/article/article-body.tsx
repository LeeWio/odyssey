"use client";

import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { createReaderExtensionKit } from "@/components/rich-text/extensions/extension-kit";

import { RichTextTableOfContents } from "@/components/rich-text/extensions/table-of-contents/components/floating-outline";
import {
  ArticleOutlineSource,
  ArticleReadingTimeSource,
} from "@/features/blog/reader/article/article-editor-outline";
import {
  normalizeRichTextDocument,
  parseJSONContent,
} from "@/components/rich-text/utils/document-normalizer";
import { RICH_TEXT_PROSE_CLASS_NAME } from "@/components/rich-text/prose";

export interface ArticleBodyProps {
  content: string | null | undefined;
  contentType?: string | null;
  /** Remount key when the source document changes. Defaults to `content`. */
  contentKey?: string | null;
  className?: string;
  shellClassName?: string;
  showTableOfContents?: boolean;
  /** Publishes the heading list to the reading action bar. */
  outlineLabel?: string;
  /** Server-rendered reading HTML. Passing it keeps hydration on one string. */
  readingHtml?: string;
}

/**
 * The server renders reading HTML from the article JSON. The editor hydrates
 * that markup, so a refresh does not pass through a skeleton.
 */
export function ArticleBody({
  content,
  contentType,
  contentKey,
  className,
  shellClassName = "border-none bg-transparent p-0",
  outlineLabel,
  readingHtml,
  showTableOfContents = true,
}: ArticleBodyProps) {
  const t = useTranslations("Article");
  const parsedContent = useMemo(() => {
    if (!content || contentType !== "JSON") return null;
    const doc = parseJSONContent(content);
    return doc ? normalizeRichTextDocument(doc) : null;
  }, [content, contentType]);

  const extensions = useMemo(() => createReaderExtensionKit(), []);
  const html = readingHtml ?? "";
  const [editorReady, setEditorReady] = useState(false);

  if (!parsedContent) {
    return <p className="text-default-500 text-base leading-8">{t("unsupportedContent")}</p>;
  }

  return (
    <RichTextEditor
      key={contentKey ?? content ?? "article-body"}
      className={className}
      isReadOnly
      extensions={extensions}
      editorOptions={{
        editorProps: {
          attributes: {
            class: RICH_TEXT_PROSE_CLASS_NAME,
          },
        },
        onCreate: () => setEditorReady(true),
      }}
      // HeroUI RichTextEditor already disables immediatelyRender for Next.js SSR.
      defaultValue={parsedContent}
    >
      <RichTextEditor.Shell className={shellClassName}>
        {outlineLabel ? <ArticleOutlineSource label={outlineLabel} /> : null}
        <ArticleReadingTimeSource />
        {editorReady ? null : (
          <div className={RICH_TEXT_PROSE_CLASS_NAME} dangerouslySetInnerHTML={{ __html: html }} />
        )}
        <RichTextEditor.Content className={editorReady ? undefined : "hidden"} />
        {showTableOfContents && !outlineLabel ? (
          <RichTextTableOfContents placement="right" />
        ) : null}
      </RichTextEditor.Shell>
    </RichTextEditor>
  );
}
