"use client";

import dynamic from "next/dynamic";

export const CommentComposerEditor = dynamic(
  () => import("./comment-composer-editor").then((module) => module.CommentComposerEditor),
  {
    ssr: false,
    loading: () => <div aria-busy="true" className="min-h-28 w-full" />,
  }
);
