"use client";

import { Typography } from "@heroui/react";
import dynamic from "next/dynamic";
import { commentProseClass } from "./comment-prose";
import { parseCommentDocument } from "./comment-document";

const RichCommentBody = dynamic(
  () => import("./rich-comment-body").then((module) => module.RichCommentBody),
  { ssr: false, loading: () => <p aria-busy="true" /> }
);

export function CommentBody({ content }: { content: string }) {
  const document = parseCommentDocument(content);
  const paragraphs = document.content ?? [];
  const plain = paragraphs.every(
    (paragraph) =>
      paragraph.type === "paragraph" &&
      (paragraph.content ?? []).every(
        (node) => node.type === "text" && typeof node.text === "string" && !node.marks?.length
      )
  );

  return (
    <Typography.Prose className={commentProseClass}>
      {plain ? (
        paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph.content?.map((node) => node.text).join("")}</p>
        ))
      ) : (
        <RichCommentBody document={document} />
      )}
    </Typography.Prose>
  );
}
