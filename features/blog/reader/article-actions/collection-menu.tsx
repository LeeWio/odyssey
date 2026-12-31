"use client";

import bookmarkIcon from "@iconify-icons/lucide/bookmark";
import wrapTextIcon from "@iconify-icons/lucide/wrap-text";
import { Button, Typography, ToggleButton } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CreateCollectionDialog } from "@/features/library/create-collection-dialog";
import { useReadingListAction } from "@/features/library/reading-list-button";
import { selectCurrentUser, selectIsAuthenticated } from "@/lib/features/auth";
import { useAddPostToCollectionMutation, useGetPostCollectionsQuery } from "@/lib/features/library";
import { useAppSelector } from "@/lib/hooks";

import { LibraryAction } from "./article-navigation";
import type { Target } from "./target";
import { useReport, type Report } from "./use-engagement";

export function CollectionMenu({
  article,
  isRefreshing = false,
  compact,
  wrapCode,
  onWrapCodeChange,
  report,
}: {
  article: Target;
  isRefreshing?: boolean;
  compact?: boolean;
  wrapCode: boolean;
  onWrapCodeChange?: (enabled: boolean) => void;
  report: Report;
}) {
  const t = useTranslations("Article");
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const username = useAppSelector(selectCurrentUser);
  const { saved, busy, pending, toggle } = useReadingListAction({
    isRefreshing,
    isSaved: Boolean(article.isInReadingList),
    postId: article.id,
  });
  const [isCreating, setIsCreating] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const collections = useGetPostCollectionsQuery(undefined, { skip: !isAuthenticated });
  const [addPost] = useAddPostToCollectionMutation();
  useReport("collections", isCreating || pending || pendingId !== null, report);

  const save = async (collectionId: number) => {
    setPendingId(collectionId);
    try {
      await addPost({ collectionId, postId: article.id }).unwrap();
    } catch {
      // The mutation displays its own failure toast.
    } finally {
      setPendingId(null);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-2 px-3 pb-4">
        <div className="flex items-center gap-2">
          {compact && <LibraryAction />}
          <Button
            fullWidth
            variant={saved ? "secondary" : "ghost"}
            aria-pressed={saved}
            isPending={pending}
            isDisabled={busy}
            onPress={() => void toggle()}
          >
            <Icon icon={bookmarkIcon} aria-hidden="true" className="size-4" />
            {saved ? t("savedForLater") : t("saveForLater")}
          </Button>
        </div>
        {onWrapCodeChange && (
          <ToggleButton isSelected={wrapCode} onChange={onWrapCodeChange} variant="ghost">
            <Icon aria-hidden="true" className="size-4" icon={wrapTextIcon} />
            {t("wrapCode")}
          </ToggleButton>
        )}
        {isAuthenticated ? (
          <div className="flex flex-col gap-1">
            <Typography className="px-2 py-1" color="muted" type="body-xs">
              {t("saveToCollection")}
            </Typography>
            {collections.isLoading ? (
              <Typography className="px-2 py-2" color="muted" type="body-sm">
                {t("loadingCollections")}
              </Typography>
            ) : (
              <>
                <Button fullWidth variant="ghost" onPress={() => setIsCreating(true)}>
                  {(collections.data?.length ?? 0) > 0 ? t("newCollection") : t("createCollection")}
                </Button>
                {collections.data?.slice(0, 5).map((collection) => (
                  <Button
                    key={collection.id}
                    fullWidth
                    isPending={pendingId === collection.id}
                    variant="ghost"
                    onPress={() => void save(collection.id)}
                  >
                    <span className="min-w-0 flex-1 truncate text-left">{collection.name}</span>
                    <span className="text-muted text-xs tabular-nums">{collection.itemCount}</span>
                  </Button>
                ))}
              </>
            )}
          </div>
        ) : null}
      </div>
      {isCreating && isAuthenticated ? (
        <CreateCollectionDialog
          key={`${article.slug}:${article.id}:${username ?? "guest"}`}
          postId={article.id}
          onClose={() => setIsCreating(false)}
        />
      ) : null}
    </>
  );
}
