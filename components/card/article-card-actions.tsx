"use client";

import {
  Bookmark,
  Check,
  Ellipsis,
  Link as LinkIcon,
  PaperPlane,
} from "@/components/icons/gravity";
import { Button, Dropdown, Label, ToggleButton, Tooltip, toast } from "@heroui/react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useReadingListAction } from "@/features/library/reading-list-button";
import { selectCurrentUser, selectIsAuthenticated } from "@/lib/features/auth";
import { useGetReadingListMembershipQuery } from "@/lib/features/library";
import { useAppSelector } from "@/lib/hooks";
import type { ArticleCardPost } from "./article-card";

type ActionPost = Pick<ArticleCardPost, "id" | "slug">;

export function ArticleCardActions({
  post,
  href,
  compact = false,
  directSave = false,
}: {
  post: ActionPost;
  href: string;
  compact?: boolean;
  directSave?: boolean;
}) {
  const username = useAppSelector(selectCurrentUser);
  return (
    <ArticleCardMenu
      key={`${username ?? "guest"}:${href}`}
      post={post}
      href={href}
      compact={compact}
      directSave={directSave}
    />
  );
}

function ArticleCardMenu({
  post,
  href,
  compact,
  directSave,
}: {
  post: ActionPost;
  href: string;
  compact: boolean;
  directSave: boolean;
}) {
  const t = useTranslations("Article");
  const card = useTranslations("ArticleCard");
  const [isOpen, setIsOpen] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const username = useAppSelector(selectCurrentUser);
  const canSave = post.id != null;
  const details = useGetReadingListMembershipQuery(
    isAuthenticated && username && post.id != null && (isOpen || directSave)
      ? { username, postId: post.id }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const hasMembership = typeof details.currentData === "boolean";
  const isChecking = isAuthenticated && canSave && (details.isFetching || details.isUninitialized);
  const { saved, busy, toggle } = useReadingListAction({
    postId: post.id,
    isSaved: details.currentData === true,
    isRefreshing: isChecking,
  });
  const saveLabel = isChecking
    ? card("checking")
    : isAuthenticated && details.isError
      ? card("retrySave")
      : saved
        ? card("removeSaved")
        : t("saveForLater");

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      if (compact) {
        toast.success(card("copied"));
      } else {
        setIsShared(true);
        window.setTimeout(() => setIsShared(false), 1800);
      }
    } catch {
      setIsShared(false);
      toast.danger(t("linkCopyFailed"));
    }
  }

  function handleSave() {
    if (details.isError) void details.refetch();
    else void toggle();
  }

  const disabledKeys = [
    ...(!canSave || busy || (isAuthenticated && !hasMembership && !details.isError)
      ? ["save-article"]
      : []),
    ...(!post.slug ? ["copy-link"] : []),
  ];

  if (directSave)
    return (
      <div className="relative z-10 ml-auto flex shrink-0 items-center gap-3">
        <Tooltip>
          <Button
            isIconOnly
            variant="ghost"
            className="group-focus-within/story:opacity-100 group-hover/story:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0"
            aria-label={card("copy")}
            isDisabled={!post.slug}
            onPress={() => void handleShare()}
          >
            <LinkIcon aria-hidden="true" className="size-5" />
          </Button>
          <Tooltip.Content>{card("copy")}</Tooltip.Content>
        </Tooltip>
        <Tooltip>
          <ToggleButton
            isIconOnly
            className="[--toggle-button-bg:color-mix(in_oklab,var(--surface)_45%,transparent)]"
            aria-label={saveLabel}
            isSelected={saved}
            aria-busy={busy}
            isDisabled={disabledKeys.includes("save-article")}
            onChange={handleSave}
          >
            {saved ? (
              <Check aria-hidden="true" className="size-5" />
            ) : (
              <Bookmark aria-hidden="true" className="size-5" />
            )}
          </ToggleButton>
          <Tooltip.Content>{saveLabel}</Tooltip.Content>
        </Tooltip>
      </div>
    );

  return (
    <div className="flex shrink-0 items-center gap-2">
      {!compact ? (
        <Button
          aria-label={isShared ? card("copied") : card("share")}
          isDisabled={!post.slug}
          isIconOnly
          size="sm"
          onPress={() => void handleShare()}
        >
          {isShared ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <PaperPlane aria-hidden="true" className="size-4" />
          )}
        </Button>
      ) : null}
      <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
        <Tooltip>
          <Button
            aria-label={card("actions")}
            isIconOnly
            size={compact ? undefined : "sm"}
            variant={compact ? "ghost" : "outline"}
          >
            <Ellipsis aria-hidden="true" className="size-4" />
          </Button>
          <Tooltip.Content>{card("actions")}</Tooltip.Content>
        </Tooltip>
        <Dropdown.Popover placement={compact ? "bottom end" : undefined}>
          <Dropdown.Menu
            disabledKeys={disabledKeys}
            onAction={(key) => {
              if (key === "copy-link") void handleShare();
              if (key === "save-article") handleSave();
            }}
          >
            <Dropdown.Item id="save-article" textValue={saveLabel}>
              <Bookmark aria-hidden="true" className="text-muted size-4" />
              <Label>{saveLabel}</Label>
            </Dropdown.Item>
            <Dropdown.Item id="copy-link" textValue={card("copy")}>
              <LinkIcon aria-hidden="true" className="text-muted size-4" />
              <Label>{card("copy")}</Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </div>
  );
}
