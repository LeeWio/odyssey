import { Avatar, Card, Link, Typography } from "@heroui/react";
import { useLocale, useTranslations } from "next-intl";

import { ArticleCardActions } from "@/components/card/article-card-actions";
import { ArrowRight } from "@/components/icons/gravity";
import type { PostDigestResponse } from "@/lib/features/post";
import { JournalArtwork, journalArtwork } from "./journal-artwork";
import { formatJournalDate, journalStoryDate, journalStoryHref } from "./journal-story";

export function JournalLeadStory({ post }: { post: PostDigestResponse }) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const href = journalStoryHref(post);
  const title = post.title || t("untitledStory");
  const date = journalStoryDate(post);
  const art = journalArtwork(post.id);
  const author = post.authorName?.trim();
  const avatar =
    author === "wei.li" && post.authorAvatar === "https://github.com/LeeWio.png"
      ? "/journal/wei-li.svg"
      : post.authorAvatar;

  return (
    <Card
      role="article"
      aria-label={title}
      data-testid="journal-lead-story"
      data-theme={art.dark ? "dark" : "light"}
      className="group/story text-foreground @container isolate h-full min-h-68 min-w-0 gap-5 overflow-hidden p-0 data-[theme=light]:[--foreground:var(--color-slate-900)] xl:min-h-72"
    >
      <JournalArtwork art={art} />
      <Card.Header className="flex-row items-center gap-3 px-5 pt-5 sm:px-6 sm:pt-6 xl:px-8">
        <Typography type="body-sm" weight="medium" truncate className="min-w-0">
          {post.category?.name || t("latest")}
        </Typography>
        <Typography
          type="body-xs"
          className="text-foreground/85 hidden shrink-0 tabular-nums @min-[20rem]:block @lg:text-sm"
        >
          {t("views", { count: post.views })}
        </Typography>
        <ArticleCardActions compact directSave post={post} href={href} />
      </Card.Header>
      <Card.Content className="justify-center gap-3 px-5 sm:px-6 xl:px-8">
        <Card.Title className="max-w-[97%] text-[1.375rem] leading-tight text-balance wrap-anywhere @lg:min-h-[2.5em] @lg:max-w-[82%] @lg:text-[1.75rem] @2xl:text-[2rem]">
          <Link
            className="text-foreground static line-clamp-3 w-full font-bold after:absolute after:inset-0 @lg:line-clamp-2"
            href={href}
          >
            {title}
          </Link>
        </Card.Title>
        {post.summary ? (
          <Card.Description className="text-foreground/90 line-clamp-2 max-w-[95%] leading-relaxed text-balance wrap-anywhere @lg:max-w-[72%] @lg:text-base">
            {post.summary}
          </Card.Description>
        ) : null}
      </Card.Content>
      <Card.Footer className="justify-between gap-2 px-5 pb-5 sm:px-6 sm:pb-6 xl:px-8">
        <div className="flex min-w-0 flex-col">
          {author ? (
            <Link
              className="text-foreground z-10 max-w-full pl-12"
              href={`/single/authors/${encodeURIComponent(author)}`}
            >
              <Avatar className="absolute top-0 left-0">
                {avatar ? <Avatar.Image alt="" src={avatar} /> : null}
                <Avatar.Fallback>{author.slice(0, 2).toUpperCase()}</Avatar.Fallback>
              </Avatar>
              <Typography
                type="body-sm"
                weight="semibold"
                truncate
                className="leading-5 @lg:text-base"
              >
                {author}
              </Typography>
            </Link>
          ) : null}
          <Typography
            type="body-xs"
            className={`text-foreground/85 tabular-nums @lg:text-sm ${author ? "pl-12" : ""}`}
          >
            <time dateTime={date || undefined}>
              {formatJournalDate(date, locale, t("recentlyPublished"))}
            </time>
          </Typography>
        </div>
        {/* The stretched title link owns this area as well, with one tab stop per article. */}
        <div
          aria-hidden="true"
          className="pointer-events-none ml-auto flex shrink-0 items-center gap-2"
        >
          <Typography type="body-sm" weight="semibold" className="hidden @min-[17rem]:block">
            {t("readStory")}
          </Typography>
          <ArrowRight className="size-5 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover/story:translate-x-1" />
        </div>
      </Card.Footer>
    </Card>
  );
}
