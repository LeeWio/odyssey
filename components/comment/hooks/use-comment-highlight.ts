"use client";

import { toast } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  useGetCommentAnchorContextQuery,
  type CommentAnchorContextResponse,
} from "@/lib/features/comment";
import {
  currentCommentAnchor,
  noCommentAnchor,
  subscribeToCommentAnchor,
} from "@/lib/comment-permalink";
import { useCommentContext } from "../context/comment-context";

interface UseCommentHighlightArgs {
  hasComment: (commentId: number) => boolean;
  onAnchorContext: (context: CommentAnchorContextResponse) => void;
}

export function useCommentHighlight({ hasComment, onAnchorContext }: UseCommentHighlightArgs) {
  const { setHighlightedCommentId, momentId, postId, isGuestbook } = useCommentContext();
  const t = useTranslations("Comments");
  const commentId = useSyncExternalStore(
    subscribeToCommentAnchor,
    currentCommentAnchor,
    noCommentAnchor
  );
  const handledId = useRef<number | null>(null);
  const isLoaded = commentId !== null && hasComment(commentId);
  const { currentData, isError } = useGetCommentAnchorContextQuery(
    { commentId: commentId ?? 0 },
    { skip: commentId === null || isLoaded }
  );

  useEffect(() => {
    if (commentId === null) {
      if (handledId.current !== null) setHighlightedCommentId(null);
      handledId.current = null;
      return;
    }
    if (handledId.current === commentId) return;
    if (isLoaded) {
      handledId.current = commentId;
      setHighlightedCommentId(commentId);
      return;
    }
    if (!currentData && !isError) return;

    handledId.current = commentId;
    const root = currentData?.rootComment;
    const matchesThread =
      root &&
      (momentId > 0
        ? root.momentId === momentId
        : isGuestbook
          ? !root.postId && !root.momentId
          : root.postId === postId);
    if (currentData && matchesThread && !currentData.targetComment.deletedPlaceholder) {
      setHighlightedCommentId(commentId);
      onAnchorContext(currentData);
    } else {
      toast.warning(t("anchorUnavailable"));
    }
  }, [
    commentId,
    currentData,
    isError,
    isGuestbook,
    isLoaded,
    momentId,
    onAnchorContext,
    postId,
    setHighlightedCommentId,
    t,
  ]);
}
