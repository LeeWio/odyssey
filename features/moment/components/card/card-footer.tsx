"use client";

import { Comment, Ellipsis, Pencil, Star, StarFill, TrashBin } from "@/components/icons/gravity";
import { Button, Dropdown, Label, Tooltip } from "@heroui/react";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";

import { ReactionButton } from "@/components/ui/reaction-button";
import { momentLayoutTransition, useMomentMotion } from "../feed-motion";

interface CardFooterProps {
  isLiked: boolean;
  isLiking: boolean;
  likesCount: number;
  commentsCount?: number;
  onLikeToggle: () => boolean;
  isCommentsOpen?: boolean;
  onCommentToggle?: () => void;
  isBookmarked?: boolean;
  isBookmarkPending?: boolean;
  onBookmarkToggle?: (selected: boolean) => boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
}

export const CardFooter = ({
  isLiked,
  isLiking,
  likesCount,
  commentsCount = 0,
  onLikeToggle,
  isCommentsOpen = false,
  onCommentToggle,
  isBookmarked = false,
  isBookmarkPending = false,
  onBookmarkToggle,
  onEdit,
  onDelete,
  isDeleting = false,
}: CardFooterProps) => {
  const t = useTranslations("Moments");
  const { enabled, reduced } = useMomentMotion();
  const bookmarkLabel = isBookmarked ? t("unsaveMoment") : t("saveMoment");
  const BookmarkIcon = isBookmarked ? StarFill : Star;

  return (
    <motion.div
      className="flex w-full flex-row items-center justify-between"
      layout={enabled ? "position" : undefined}
      transition={{ layout: reduced ? { duration: 0 } : momentLayoutTransition }}
    >
      <div className="flex flex-row items-center gap-1">
        <Tooltip delay={300}>
          <ReactionButton
            size="sm"
            icon="heart"
            selected={isLiked}
            count={likesCount}
            showCount="positive"
            idleVariant="ghost"
            idleColor="inherit"
            selectedVariant="danger-soft"
            selectedColor="danger"
            onSelectedChange={onLikeToggle}
            isPending={isLiking}
            animationEnabled={enabled && !reduced}
            label={isLiked ? t("unlike") : t("like")}
          />
          <Tooltip.Content>{isLiked ? t("unlike") : t("like")}</Tooltip.Content>
        </Tooltip>

        {onCommentToggle ? (
          <Button
            size="sm"
            variant={isCommentsOpen ? "secondary" : "ghost"}
            onPress={onCommentToggle}
            aria-expanded={isCommentsOpen}
            aria-haspopup="dialog"
            aria-label={t("openComments", { count: commentsCount })}
          >
            <Comment aria-hidden="true" className="m-0 size-4" />
            {commentsCount > 0 ? (
              <span className="text-xs tabular-nums">{commentsCount}</span>
            ) : null}
          </Button>
        ) : null}
      </div>

      {onEdit || onDelete || onBookmarkToggle ? (
        <Dropdown>
          <Button
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label={t("moreOptions")}
            data-moment-menu
          >
            <Ellipsis aria-hidden="true" className="m-0 size-4" />
          </Button>
          <Dropdown.Popover placement="bottom end">
            <Dropdown.Menu aria-label={t("moreOptions")}>
              {onEdit ? (
                <Dropdown.Item id="edit" textValue={t("editMoment")} onPress={onEdit}>
                  <Pencil aria-hidden="true" className="size-4" />
                  <Label>{t("editMoment")}</Label>
                </Dropdown.Item>
              ) : null}
              {onBookmarkToggle ? (
                <Dropdown.Item
                  id="bookmark"
                  textValue={bookmarkLabel}
                  isDisabled={isBookmarkPending}
                  onPress={() => onBookmarkToggle(!isBookmarked)}
                >
                  <BookmarkIcon aria-hidden="true" className="size-4" />
                  <Label>{bookmarkLabel}</Label>
                </Dropdown.Item>
              ) : null}
              {onDelete ? (
                <Dropdown.Item
                  id="delete"
                  variant="danger"
                  textValue={t("deleteMoment")}
                  isDisabled={isDeleting}
                  onPress={onDelete}
                >
                  <TrashBin aria-hidden="true" className="size-4" />
                  <Label>{t("deleteMoment")}</Label>
                </Dropdown.Item>
              ) : null}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      ) : null}
    </motion.div>
  );
};
