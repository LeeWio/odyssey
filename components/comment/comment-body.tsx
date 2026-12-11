"use client";

import { Typography } from "@heroui/react";
import { commentProseClass } from "./comment-prose";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import { commentExtensions, parseCommentDocument } from "./comment-document";

export function CommentBody({ content }: { content: string }) {
  return (
    <Typography.Prose className={commentProseClass}>
      {renderToReactElement({
        content: parseCommentDocument(content),
        extensions: commentExtensions,
      })}
    </Typography.Prose>
  );
}
