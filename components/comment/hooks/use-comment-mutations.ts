"use client";

import { toast } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import {
  commentApi,
  publishedCommentTags,
  publishedGuestbookCommentTags,
  publishedMomentCommentTags,
  relatedContentCountTags,
  type CommentLikePatch,
  type CommentPublishResponse,
  useDeleteMyCommentMutation,
  useEditMyCommentMutation,
  useLikeCommentMutation,
  usePostGuestbookEntryMutation,
  usePublishCommentMutation,
  usePublishMomentCommentMutation,
  useReportCommentMutation,
  useUnlikeCommentMutation,
} from "@/lib/features/comment";
import { setLoginOpen } from "@/lib/features/ui";
import { useAppDispatch } from "@/lib/hooks";
import { useCommentContext } from "../context/comment-context";
import type { EnhancedComment } from "../types";
import { commentDebug } from "@/lib/comment-debug";

export interface GuestCommentIdentity {
  guestName: string;
  guestEmail?: string;
  guestWebsite?: string;
}

interface MutationHookProps {
  addPendingComment: (c: EnhancedComment) => void;
  markPendingCommentSubmitted: (id: number, submission: CommentPublishResponse | null) => void;
  markPendingCommentFailed: (id: number) => void;
  markPendingCommentRetrying: (id: number) => void;
  applyLikeOverride: (
    id: number,
    currentLiked: boolean,
    currentCount: number,
    liked: boolean
  ) => CommentLikePatch;
  revertLikeOverride: (id: number, snapshot: CommentLikePatch) => void;
  reconcileEditedComment: (commentId: number, content: string) => void;
  reconcileDeletedComment: (commentId: number) => void;
}

export function useCommentMutations({
  addPendingComment,
  markPendingCommentSubmitted,
  markPendingCommentFailed,
  markPendingCommentRetrying,
  applyLikeOverride,
  revertLikeOverride,
  reconcileEditedComment,
  reconcileDeletedComment,
}: MutationHookProps) {
  const dispatch = useAppDispatch();
  const t = useTranslations("Comments");
  const { isGuestbook, isMoment, postId, momentId, currentUser, currentUserId, isAuthenticated } =
    useCommentContext();
  const [publishCommentApi] = usePublishCommentMutation();
  const [publishMomentCommentApi] = usePublishMomentCommentMutation();
  const [postGuestbookEntryApi] = usePostGuestbookEntryMutation();
  const [editMyCommentApi] = useEditMyCommentMutation();
  const [deleteMyCommentApi] = useDeleteMyCommentMutation();
  const [likeCommentApi] = useLikeCommentMutation();
  const [unlikeCommentApi] = useUnlikeCommentMutation();
  const [reportCommentApi] = useReportCommentMutation();
  const submissions = useRef(
    new Map<
      number,
      {
        signature: string;
        key: string;
        guestFields: Omit<GuestCommentIdentity, "guestName"> & { guestName?: string };
        inFlight: boolean;
      }
    >()
  );
  const tempIdSequence = useRef(0);
  const pendingLikes = useRef(new Set<number>());
  const [pendingLikeIds, setPendingLikeIds] = useState<ReadonlySet<number>>(new Set());

  const invalidateAfterReconciliation = (parentId: number | null) => {
    const invalidate = () => {
      const tags = isGuestbook
        ? publishedGuestbookCommentTags
        : isMoment
          ? publishedMomentCommentTags(momentId, parentId ?? undefined)
          : [
              ...publishedCommentTags(postId, parentId ?? undefined),
              ...relatedContentCountTags(postId),
            ];
      dispatch(commentApi.util.invalidateTags(tags));
    };

    if (typeof requestAnimationFrame === "undefined") {
      queueMicrotask(invalidate);
      return;
    }
    requestAnimationFrame(invalidate);
  };

  const createIdempotencyKey = () => {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
    return `comment-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const createOptimisticComment = (
    tempId: number,
    content: string,
    parentId: number | null,
    guest?: GuestCommentIdentity
  ): EnhancedComment => {
    const guestName = guest?.guestName.trim();
    return {
      id: tempId,
      parentId,
      content,
      authorUserId: guestName ? null : currentUserId,
      username: guestName || currentUser || "Anonymous",
      nickname: guestName || currentUser || "Anonymous",
      anonymous: Boolean(guestName),
      website: guest?.guestWebsite ?? null,
      avatar: "",
      status: "PENDING",
      postId: isMoment ? null : postId,
      momentId: isMoment ? momentId : null,
      createdAt: new Date().toISOString(),
      children: [],
      likesCount: 0,
      reportsCount: 0,
      replyCount: 0,
      likedByCurrentUser: false,
      viewerCanEdit: true,
      viewerCanDelete: true,
      pinned: false,
      featured: false,
      deletedPlaceholder: false,
      editedAt: null,
      isPending: true,
    };
  };

  const publishComment = async (
    content: string,
    parentId: number | null = null,
    existingTempId?: number,
    guest?: GuestCommentIdentity
  ): Promise<boolean> => {
    const guestName = guest?.guestName.trim();
    const guestEmail = guest?.guestEmail?.trim() || undefined;
    const guestWebsite = guest?.guestWebsite?.trim() || undefined;
    if (!isAuthenticated && !guestName) {
      toast.warning(t("displayNameRequired"));
      return false;
    }

    if (!isGuestbook && !isMoment && postId <= 0) {
      toast.danger(t("threadUnavailable"));
      return false;
    }
    if (isMoment && momentId <= 0) {
      toast.danger(t("momentThreadUnavailable"));
      return false;
    }

    const guestFields = guestName ? { guestName, guestEmail, guestWebsite } : {};
    const signature = JSON.stringify([
      postId,
      momentId,
      parentId,
      currentUserId,
      content,
      guestFields,
    ]);
    const matchingAttempt = [...submissions.current].find(
      ([, attempt]) => attempt.signature === signature
    );
    const previousId = existingTempId ?? matchingAttempt?.[0];
    const tempId = previousId ?? -(Date.now() * 1000 + (tempIdSequence.current++ % 1000));
    const attempt = submissions.current.get(tempId) ?? {
      signature,
      key: createIdempotencyKey(),
      guestFields,
      inFlight: false,
    };
    if (attempt.inFlight) return false;
    attempt.inFlight = true;
    submissions.current.set(tempId, attempt);
    const { key: idempotencyKey } = attempt;
    commentDebug("mutation:publish-start", {
      postId,
      momentId,
      parentId,
      tempId,
      isGuestbook,
      isMoment,
    });

    if (previousId !== undefined) {
      markPendingCommentRetrying(tempId);
    } else {
      addPendingComment(createOptimisticComment(tempId, content, parentId, guest));
    }

    try {
      if (isGuestbook) {
        const submission = await postGuestbookEntryApi({
          content,
          parentId: parentId || undefined,
          ...attempt.guestFields,
          idempotencyKey,
          deferInvalidation: true,
        }).unwrap();
        markPendingCommentSubmitted(tempId, submission);
      } else if (isMoment) {
        const submission = await publishMomentCommentApi({
          content,
          momentId,
          parentId: parentId || undefined,
          ...attempt.guestFields,
          idempotencyKey,
          deferInvalidation: true,
        }).unwrap();
        markPendingCommentSubmitted(tempId, submission);
      } else {
        const submission = await publishCommentApi({
          content,
          postId,
          parentId: parentId || undefined,
          ...attempt.guestFields,
          idempotencyKey,
          deferInvalidation: true,
        }).unwrap();
        markPendingCommentSubmitted(tempId, submission);
      }

      invalidateAfterReconciliation(parentId);
      submissions.current.delete(tempId);
      commentDebug("mutation:publish-marked-submitted", { postId, parentId, tempId });
      return true;
    } catch (err) {
      commentDebug("mutation:publish-api-rejected", {
        postId,
        parentId,
        tempId,
        error: err instanceof Error ? err.message : String(err),
      });
      console.error("Comment submission failed, keeping in local failed list:", err);
      attempt.inFlight = false;
      markPendingCommentFailed(tempId);
      return false;
    }
  };

  const retryPublishComment = async (
    tempId: number,
    content: string,
    parentId: number | null,
    guest?: GuestCommentIdentity
  ): Promise<boolean> => {
    return publishComment(content, parentId, tempId, guest);
  };

  const toggleLike = async (id: number, currentIsLiked: boolean, currentLikesCount = 0) => {
    if (!isAuthenticated) {
      toast.warning(t("signInToReact"));
      dispatch(setLoginOpen(true));
      return;
    }

    // Claim before rendering the optimistic change so rapid opposite actions
    // cannot race and roll back or overwrite one another.
    if (pendingLikes.current.has(id)) return;
    pendingLikes.current.add(id);
    setPendingLikeIds(new Set(pendingLikes.current));

    const nextLiked = !currentIsLiked;
    const previous: CommentLikePatch = {
      likedByCurrentUser: currentIsLiked,
      likesCount: Math.max(0, currentLikesCount),
    };
    try {
      applyLikeOverride(id, currentIsLiked, currentLikesCount, nextLiked);
      const snapshot = nextLiked
        ? await likeCommentApi(id).unwrap()
        : await unlikeCommentApi(id).unwrap();
      revertLikeOverride(id, {
        likedByCurrentUser: snapshot.liked,
        likesCount: snapshot.likesCount,
      });
    } catch (err) {
      revertLikeOverride(id, previous);
      console.error("Failed to sync comment like state:", err);
      toast.danger(t("reactionFailed"));
    } finally {
      pendingLikes.current.delete(id);
      setPendingLikeIds(new Set(pendingLikes.current));
    }
  };

  const editComment = async (id: number, newContent: string) => {
    try {
      await editMyCommentApi({ id, content: newContent }).unwrap();
      reconcileEditedComment(id, newContent);
      return true;
    } catch (err) {
      console.error("Failed to sync comment edit:", err);
      toast.danger(t("editFailed"));
      return false;
    }
  };

  const deleteComment = async (id: number) => {
    try {
      await deleteMyCommentApi(id).unwrap();
      reconcileDeletedComment(id);
      const tags = isGuestbook
        ? publishedGuestbookCommentTags
        : isMoment
          ? publishedMomentCommentTags(momentId)
          : [...publishedCommentTags(postId), ...relatedContentCountTags(postId)];
      dispatch(commentApi.util.invalidateTags(tags));
      return true;
    } catch (err) {
      console.error("Failed to sync comment deletion:", err);
      toast.danger(t("deleteFailed"));
      return false;
    }
  };

  const reportComment = async (id: number, reason: string) => {
    if (!isAuthenticated) {
      toast.warning(t("signInToReport"));
      dispatch(setLoginOpen(true));
      return false;
    }

    try {
      await reportCommentApi({ id, reason }).unwrap();
      toast.success(t("reportSubmitted"));
      return true;
    } catch (err) {
      console.error("Failed to sync comment report:", err);
      toast.danger(t("reportFailed"));
      return false;
    }
  };

  return {
    publishComment,
    retryPublishComment,
    toggleLike,
    pendingLikeIds,
    editComment,
    deleteComment,
    reportComment,
  };
}
