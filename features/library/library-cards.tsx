"use client";

import eyeIcon from "@iconify-icons/gravity-ui/eye";
import heartIcon from "@iconify-icons/gravity-ui/heart";
import pencilIcon from "@iconify-icons/gravity-ui/pencil";
import playIcon from "@iconify-icons/gravity-ui/play";
import trashBinIcon from "@iconify-icons/gravity-ui/trash-bin";
import xIcon from "@iconify-icons/lucide/x";
import {
  Button,
  Card,
  Chip,
  Link,
  ProgressBar,
  Skeleton,
  Tooltip,
  Typography,
} from "@heroui/react";
import { Icon } from "@iconify/react";

import { getSmartColorTone, SmartColorSurface } from "@/components/background/smart-color-surface";
import type {
  FavoritePostResponse,
  PostCollectionResponse,
  RecommendedPostResponse,
  ReadingHistoryResponse,
  ReadingListPostResponse,
} from "@/lib/features/library";
import type { PostDigestResponse } from "@/lib/features/post";
import { getReadingPositionHref } from "@/lib/reading-position";
import { useRelativeTime } from "@/lib/relative-time";
import { useLocale, useTranslations } from "next-intl";

import { formatDate } from "./library-format";

export function LibraryPostVisual({ post }: { post: PostDigestResponse }) {
  return (
    <SmartColorSurface
      className="h-full"
      seed={`library-${post.slug}`}
      tone={getSmartColorTone({
        categoryName: post.category?.name,
        title: post.title,
      })}
    >
      <div aria-hidden="true" className="aspect-[16/10] w-full" />
    </SmartColorSurface>
  );
}

export function RecommendedCard({
  entry,
  isHiding,
  onHide,
}: {
  entry: RecommendedPostResponse;
  isHiding: boolean;
  onHide: (postId: number) => void;
}) {
  const t = useTranslations("Library");
  const { post } = entry;

  return (
    <Card variant="secondary" className="h-full overflow-hidden p-0">
      <LibraryPostVisual post={post} />
      <Card.Header>
        <div className="flex items-center justify-between gap-3">
          {post.category?.name ? (
            <Chip size="sm" variant="soft">
              {post.category.name}
            </Chip>
          ) : (
            <span />
          )}
          <Tooltip>
            <Button
              isIconOnly
              aria-label={t("hideRecommendation", { title: post.title })}
              isPending={isHiding}
              size="sm"
              variant="ghost"
              onPress={() => onHide(post.id)}
            >
              <Icon aria-hidden="true" className="size-4" icon={xIcon} />
            </Button>
            <Tooltip.Content>{t("notInterested")}</Tooltip.Content>
          </Tooltip>
        </div>
        <Link className="no-underline" href={`/single/${post.slug}`}>
          <Card.Title className="line-clamp-2 text-lg">{post.title}</Card.Title>
        </Link>
        {post.summary ? (
          <Card.Description className="line-clamp-2">{post.summary}</Card.Description>
        ) : null}
      </Card.Header>
      <Card.Footer className="mt-auto justify-between gap-3">
        <Typography color="muted" type="body-xs" className="line-clamp-1">
          {entry.reason}
        </Typography>
        <Link
          className="text-accent shrink-0 text-sm font-medium no-underline"
          href={`/single/${post.slug}`}
        >
          {t("read")}
        </Link>
      </Card.Footer>
    </Card>
  );
}

export function ReadingCard({ entry }: { entry: ReadingHistoryResponse }) {
  const t = useTranslations("Library");
  const formatRelativeTime = useRelativeTime();
  const { lastReadAt, post, positionAnchor, currentProgressPercent } = entry;
  const href = getReadingPositionHref(post.slug, positionAnchor);

  return (
    <Link className="block h-full no-underline" href={href}>
      <Card variant="secondary" className="h-full overflow-hidden p-0">
        <LibraryPostVisual post={post} />
        <Card.Header>
          <div className="flex items-start justify-between gap-3">
            {post.category?.name ? (
              <Chip size="sm" variant="soft">
                {post.category.name}
              </Chip>
            ) : (
              <span />
            )}
            <span className="text-muted shrink-0 font-mono text-xs tabular-nums">
              {currentProgressPercent}%
            </span>
          </div>
          <Card.Title className="line-clamp-2 text-lg">{post.title}</Card.Title>
          {post.summary ? (
            <Card.Description className="line-clamp-2">{post.summary}</Card.Description>
          ) : null}
        </Card.Header>
        <Card.Footer className="mt-auto flex-col items-stretch gap-3">
          <ProgressBar
            aria-label={t("readingProgress", { title: post.title })}
            size="sm"
            value={currentProgressPercent}
          >
            <ProgressBar.Track>
              <ProgressBar.Fill />
            </ProgressBar.Track>
          </ProgressBar>
          <div className="flex items-center justify-between gap-3">
            <Typography color="muted" type="body-xs" className="line-clamp-1">
              {t("readAt", { time: formatRelativeTime(lastReadAt) })}
            </Typography>
            <span className="text-accent inline-flex shrink-0 items-center gap-1.5 text-sm font-medium">
              {t("continue")}
              <Icon icon={playIcon} aria-hidden="true" className="size-3.5" />
            </span>
          </div>
        </Card.Footer>
      </Card>
    </Link>
  );
}

export function FavoriteCard({ entry }: { entry: FavoritePostResponse }) {
  const t = useTranslations("Library");
  const locale = useLocale();
  const { post } = entry;

  return (
    <Link className="block h-full no-underline" href={`/single/${post.slug}`}>
      <Card variant="secondary" className="h-full overflow-hidden p-0">
        <LibraryPostVisual post={post} />
        <Card.Header>
          <div className="flex items-center justify-between gap-3">
            {post.category?.name ? (
              <Chip size="sm" variant="soft">
                {post.category.name}
              </Chip>
            ) : (
              <span />
            )}
            <Icon icon={heartIcon} aria-hidden="true" className="text-danger size-4 shrink-0" />
          </div>
          <Card.Title className="line-clamp-2 text-lg">{post.title}</Card.Title>
          {post.summary ? (
            <Card.Description className="line-clamp-2">{post.summary}</Card.Description>
          ) : null}
        </Card.Header>
        <Card.Footer className="mt-auto justify-between gap-3">
          <Typography color="muted" type="body-xs">
            {t("savedAt", {
              date: formatDate(entry.favoritedAt, locale, t("recently")),
            })}
          </Typography>
          <span className="text-accent text-sm font-medium">{t("read")}</span>
        </Card.Footer>
      </Card>
    </Link>
  );
}

export function ReadingListCard({
  entry,
  isRemoving,
  onRemove,
}: {
  entry: ReadingListPostResponse;
  isRemoving: boolean;
  onRemove: (postId: number) => void;
}) {
  const t = useTranslations("Library");
  const locale = useLocale();
  const { post } = entry;

  return (
    <Card variant="secondary" className="h-full overflow-hidden p-0">
      <LibraryPostVisual post={post} />
      <Card.Header>
        <div className="flex items-start justify-between gap-3">
          {post.category?.name ? (
            <Chip size="sm" variant="soft">
              {post.category.name}
            </Chip>
          ) : (
            <span />
          )}
          <Tooltip>
            <Button
              isIconOnly
              aria-label={t("removeFromReadingList", { title: post.title })}
              isDisabled={isRemoving}
              isPending={isRemoving}
              size="sm"
              variant="ghost"
              onPress={() => onRemove(post.id)}
            >
              <Icon icon={trashBinIcon} aria-hidden="true" className="size-4" />
            </Button>
            <Tooltip.Content>{t("removeFromReadingListLabel")}</Tooltip.Content>
          </Tooltip>
        </div>
        <Link className="no-underline" href={`/single/${post.slug}`}>
          <Card.Title className="line-clamp-2 text-lg">{post.title}</Card.Title>
        </Link>
        {post.summary ? (
          <Card.Description className="line-clamp-2">{post.summary}</Card.Description>
        ) : null}
      </Card.Header>
      <Card.Footer className="mt-auto justify-between gap-3">
        <Typography color="muted" type="body-xs">
          {t("addedAt", {
            date: formatDate(entry.addedAt, locale, t("recently")),
          })}
        </Typography>
        <Link
          className="text-accent shrink-0 text-sm font-medium no-underline"
          href={`/single/${post.slug}`}
        >
          {t("read")}
        </Link>
      </Card.Footer>
    </Card>
  );
}

export function FollowingCard({ post }: { post: PostDigestResponse }) {
  const t = useTranslations("Library");
  const locale = useLocale();

  return (
    <Link className="block h-full no-underline" href={`/single/${post.slug}`}>
      <Card variant="secondary" className="h-full overflow-hidden p-0">
        <LibraryPostVisual post={post} />
        <Card.Header>
          {post.category?.name ? (
            <Chip size="sm" variant="soft">
              {post.category.name}
            </Chip>
          ) : null}
          <Card.Title className="line-clamp-2 text-lg">{post.title}</Card.Title>
          {post.summary ? (
            <Card.Description className="line-clamp-2">{post.summary}</Card.Description>
          ) : null}
        </Card.Header>
        <Card.Footer className="mt-auto justify-between gap-3">
          <Typography color="muted" type="body-xs">
            {formatDate(post.publishedAt, locale, t("recently"))}
          </Typography>
          <Typography
            color="muted"
            type="body-xs"
            className="flex shrink-0 items-center gap-1.5 tabular-nums"
          >
            <Icon icon={eyeIcon} aria-hidden="true" className="size-3.5" />
            {post.views.toLocaleString(locale)}
          </Typography>
        </Card.Footer>
      </Card>
    </Link>
  );
}

export function LibrarySkeleton({ count = 3 }: { count?: number }) {
  const t = useTranslations("Library");

  return (
    <div
      aria-busy="true"
      aria-label={t("loading")}
      className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4"
      role="status"
    >
      {Array.from({ length: count }, (_, index) => (
        <Card key={index} variant="secondary" className="overflow-hidden p-0">
          <Skeleton className="aspect-[16/10] w-full rounded-none" />
          <Card.Header>
            <Skeleton className="h-5 w-20 rounded-lg" />
            <Skeleton className="h-6 w-4/5 rounded-lg" />
            <Skeleton className="h-4 w-full rounded-lg" />
          </Card.Header>
        </Card>
      ))}
    </div>
  );
}

export function EmptyLibrarySection({
  description,
  title,
}: {
  description: string;
  title: string;
}) {
  return (
    <Card variant="secondary" className="items-start gap-2">
      <Card.Header>
        <Card.Title>{title}</Card.Title>
        <Card.Description>{description}</Card.Description>
      </Card.Header>
    </Card>
  );
}

export function CollectionCard({
  collection,
  isSelected,
  onDelete,
  onEdit,
  onSelect,
}: {
  collection: PostCollectionResponse;
  isSelected: boolean;
  onDelete: (collection: PostCollectionResponse) => void;
  onEdit: (collection: PostCollectionResponse) => void;
  onSelect: (collectionId: number) => void;
}) {
  const t = useTranslations("Library");
  const locale = useLocale();

  return (
    <Card
      variant={isSelected ? "tertiary" : "secondary"}
      className="h-full gap-4 transition-colors"
    >
      <Card.Header className="gap-2 p-0">
        <div className="flex items-start justify-between gap-3">
          <Chip size="sm" variant="soft">
            {t("articleCount", {
              count: collection.itemCount.toLocaleString(locale),
            })}
          </Chip>
          <div className="flex shrink-0 gap-1">
            <Tooltip>
              <Button
                isIconOnly
                aria-label={t("editNamed", { name: collection.name })}
                size="sm"
                variant="ghost"
                onPress={() => onEdit(collection)}
              >
                <Icon icon={pencilIcon} aria-hidden="true" className="size-3.5" />
              </Button>
              <Tooltip.Content>{t("editCollection")}</Tooltip.Content>
            </Tooltip>
            <Tooltip>
              <Button
                isIconOnly
                aria-label={t("deleteNamed", { name: collection.name })}
                size="sm"
                variant="ghost"
                onPress={() => onDelete(collection)}
              >
                <Icon icon={trashBinIcon} aria-hidden="true" className="size-3.5" />
              </Button>
              <Tooltip.Content>{t("deleteCollection")}</Tooltip.Content>
            </Tooltip>
          </div>
        </div>
        <Card.Title className="line-clamp-2 text-lg">{collection.name}</Card.Title>
        {collection.description ? (
          <Card.Description className="line-clamp-2">{collection.description}</Card.Description>
        ) : null}
      </Card.Header>
      <Card.Footer className="mt-auto justify-end p-0">
        <Button
          aria-label={t("viewNamed", { name: collection.name })}
          aria-pressed={isSelected}
          size="sm"
          variant={isSelected ? "secondary" : "ghost"}
          onPress={() => onSelect(collection.id)}
        >
          {isSelected ? t("viewing") : t("viewCollection")}
        </Button>
      </Card.Footer>
    </Card>
  );
}
