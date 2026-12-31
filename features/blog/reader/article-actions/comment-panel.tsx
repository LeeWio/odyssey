"use client";

import { ScrollShadow } from "@heroui/react";
import { motion } from "motion/react";
import { useDeferredValue, type ReactNode } from "react";
import { CommentHeader } from "@/components/comment/comment-header";
import { CommentSystem } from "@/components/comment/comment-system";
import type { usePanelReveal } from "./use-reading-surface";

// Let the shell and composer respond while React renders an incoming thread.
function Thread({ children }: { children: ReactNode }) {
  return useDeferredValue(children);
}

export function CommentPanel({
  postId,
  reveal,
}: {
  postId: number;
  reveal: ReturnType<typeof usePanelReveal>;
}) {
  const { header, body, footer } = reveal;
  return (
    <CommentSystem postId={postId}>
      {({
        totalCount,
        isInitialCountLoading,
        newCount,
        isLoadingNew,
        onLoadNew,
        commentList,
        commentInput,
      }) => (
        <>
          <motion.div style={header} className="shrink-0 pr-4 pb-3 pl-11">
            <CommentHeader
              isCountLoading={isInitialCountLoading}
              totalCount={totalCount}
              newCount={newCount}
              isLoadingNew={isLoadingNew}
              onLoadNew={onLoadNew}
            />
          </motion.div>
          <motion.div style={body} className="min-h-0 flex-1">
            <ScrollShadow hideScrollBar className="h-full overscroll-contain px-3" size={18}>
              <Thread>{commentList}</Thread>
            </ScrollShadow>
          </motion.div>
          <motion.div
            style={footer}
            className="max-h-[50%] shrink-0 overflow-y-auto overscroll-contain p-3"
          >
            {commentInput}
          </motion.div>
        </>
      )}
    </CommentSystem>
  );
}
