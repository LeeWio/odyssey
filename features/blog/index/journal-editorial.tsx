"use client";

import { Card, Link, Separator, Skeleton, Typography } from "@heroui/react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ArticleCardActions } from "@/components/card/article-card-actions";
import type { PostDigestResponse } from "@/lib/features/post";
import { JOURNAL_PAGE_SIZE } from "@/lib/features/post/journal-query";

import {
  formatJournalDate,
  groupJournalMonths,
  journalStoryDate,
  journalStoryHref,
  journalStoryKey,
  type JournalStory,
} from "./journal-story";
import { JournalLeadStory } from "./journal-lead-story";

export function JournalMasthead({ children }: { children: ReactNode }) {
  const t = useTranslations("Journal");

  return (
    <header className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-2 sm:gap-3">
        <Typography type="h1" className="text-4xl sm:text-5xl lg:text-6xl">
          {t("title")}
        </Typography>
        <Typography color="muted">{t("description")}</Typography>
      </div>
      {children}
    </header>
  );
}

function JournalStoryRow({ post }: { post: JournalStory }) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const title = post.title || t("untitledStory");
  const href = journalStoryHref(post);
  const date = journalStoryDate(post);

  return (
    <Card
      variant="transparent"
      role="article"
      aria-label={title}
      className="min-w-0 flex-row items-center gap-3 px-0"
    >
      <Card.Content className="min-w-0 gap-1">
        <Card.Title className="text-base sm:text-lg">
          <Link href={href} className="max-w-full wrap-anywhere">
            {title}
          </Link>
        </Card.Title>
        <Typography
          type="body-sm"
          className="text-foreground/80 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 wrap-anywhere"
        >
          <time dateTime={date || undefined} className="tabular-nums">
            {formatJournalDate(date, locale, t("recentlyPublished"))}
          </time>
          {post.category?.name && <span>{post.category.name}</span>}
          {post.authorName && (
            <Link
              href={`/single/authors/${encodeURIComponent(post.authorName)}`}
              className="max-w-full wrap-anywhere"
            >
              {post.authorName}
            </Link>
          )}
        </Typography>
      </Card.Content>
      <ArticleCardActions compact href={href} post={post} />
    </Card>
  );
}

export function JournalStoryList({
  posts,
  showLeads,
}: {
  posts: PostDigestResponse[];
  showLeads: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("Journal");
  if (showLeads)
    return (
      <ol
        className={`grid min-w-0 gap-4 sm:gap-5 ${posts.length > 1 ? "md:grid-cols-2" : ""}`}
        data-testid="journal-latest-list"
      >
        {posts.map((post) => (
          <li key={journalStoryKey(post)} className="min-w-0">
            {post.slug ? <JournalLeadStory post={post} /> : <JournalStoryRow post={post} />}
          </li>
        ))}
      </ol>
    );

  return (
    <div className="flex min-w-0 flex-col gap-8" data-testid="journal-latest-list">
      {groupJournalMonths(posts, locale, t("recentlyPublished")).map(([month, entries]) => (
        <section
          key={month}
          aria-label={month}
          className="grid min-w-0 gap-x-6 md:grid-cols-[minmax(0,1fr)_minmax(0,4fr)]"
        >
          <Typography type="h3" className="pt-4 text-lg tabular-nums">
            {month}
          </Typography>
          <ol className="min-w-0">
            {entries.map((post) => (
              <li key={journalStoryKey(post)}>
                <JournalStoryRow post={post} />
                <Separator />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function JournalStoryListSkeleton({ showLeads }: { showLeads: boolean }) {
  const t = useTranslations("Journal");
  return (
    <div
      className={showLeads ? "grid gap-5 md:grid-cols-2" : "grid gap-4"}
      role="status"
      aria-label={t("loadingStories")}
    >
      {Array.from({ length: showLeads ? 2 : JOURNAL_PAGE_SIZE }, (_, index) => (
        <Skeleton key={index} className={showLeads ? "h-80" : "h-20"} aria-hidden="true" />
      ))}
    </div>
  );
}
