"use client";

import { toast } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { useGetCommentAnchorContextQuery } from "@/lib/features/comment";
import {
  currentCommentAnchor,
  momentCommentHref,
  noCommentAnchor,
  subscribeToCommentAnchor,
} from "@/lib/comment-permalink";

export function LegacyMomentCommentLocation() {
  const router = useRouter();
  const t = useTranslations("Comments");
  const commentId = useSyncExternalStore(
    subscribeToCommentAnchor,
    currentCommentAnchor,
    noCommentAnchor
  );
  const { currentData, isError } = useGetCommentAnchorContextQuery(
    { commentId: commentId ?? 0 },
    { skip: commentId === null }
  );

  useEffect(() => {
    if (!commentId) return;
    const momentId = currentData?.rootComment.momentId;
    if (momentId) router.replace(momentCommentHref(momentId, commentId));
    else if (currentData || isError) toast.warning(t("anchorUnavailable"));
  }, [commentId, currentData, isError, router, t]);

  return null;
}
