"use client";

import { Card, Chip, Link, Skeleton, Typography } from "@heroui/react";
import arrowUpRightIcon from "@iconify-icons/gravity-ui/arrow-up-right";
import { Icon } from "@iconify/react";
import { motion } from "motion/react";
import Image from "next/image";
import NextLink from "next/link";
import { useTranslations } from "next-intl";

import { Section } from "@/components/layout/section";
import { useNearViewport } from "@/hooks/use-near-viewport";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { useResolvedThemeMode } from "@/hooks/use-resolved-theme-mode";
import { useGetFeaturedPostsQuery } from "@/lib/features/post";
import type { ResolvedThemeMode } from "@/lib/theme";
import { createPageReveal } from "@/lib/motion";

import {
  HOME_SECTION_DESCRIPTION,
  HOME_SECTION_HEADER_CENTERED,
  HOME_SECTION_TITLE,
} from "./layout";
import { SectionLoadError } from "./section-load-error";
import { FEATURED_WRITING_LIMIT, illustratedPosts } from "./writing-artwork";

// Share the image, category, title and summary rows across cards, including short feeds.
const WRITING_GRID =
  "mx-auto grid max-w-sm grid-cols-1 @min-[45rem]/home-section:grid-cols-none @min-[45rem]/home-section:justify-center gap-y-6 @min-[45rem]/home-section:max-w-full @min-[45rem]/home-section:auto-cols-[minmax(0,22rem)] @min-[45rem]/home-section:grid-flow-col @min-[45rem]/home-section:grid-rows-[auto_auto_auto_auto] @min-[45rem]/home-section:gap-x-4 @min-[45rem]/home-section:gap-y-2 @min-[60rem]/home-section:gap-x-6";
const CARD_ROWS =
  "grid min-w-0 @min-[45rem]/home-section:row-span-4 @min-[45rem]/home-section:grid-rows-subgrid";
const CARD_LAYOUT = `${CARD_ROWS} gap-2 p-1.5`;
const ART_FRAME =
  "bg-surface-secondary aspect-[100/73] w-full overflow-hidden rounded-[calc(min(32px,var(--radius-3xl))-0.375rem)]";

function FeaturedWritingPlaceholder() {
  return (
    <div aria-hidden="true" className={WRITING_GRID}>
      {Array.from({ length: FEATURED_WRITING_LIMIT }, (_, index) => (
        <Card key={index} className={CARD_LAYOUT}>
          <Skeleton className={ART_FRAME} />
          <Skeleton className="mx-3 mt-3 h-5 w-24" />
          <Skeleton className="mx-3 h-12" />
          <Skeleton className="mx-3 mb-5 h-16" />
        </Card>
      ))}
    </div>
  );
}

function WritingCard({
  post,
  artwork,
  mode,
}: ReturnType<typeof illustratedPosts>[number] & { mode: ResolvedThemeMode }) {
  const t = useTranslations("Home.writing");
  return (
    <NextLink
      href={`/single/${post.slug}`}
      aria-label={post.title}
      className={`${CARD_ROWS} group focus-visible:outline-focus rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1`}
    >
      <Card className={CARD_LAYOUT}>
        <div className={ART_FRAME}>
          <Image
            src={`/home/writing/${artwork}-${mode}.webp`}
            alt=""
            width={832}
            height={607}
            loading="eager"
            unoptimized
            className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]"
          />
        </div>
        <div className="mx-3 mt-3 flex min-w-0 items-center justify-between gap-2">
          <Chip size="sm" variant="soft" className="min-w-0">
            <span className="block truncate">
              {post.category?.name?.trim() || t("fallbackCategory")}
            </span>
          </Chip>
          <Icon
            icon={arrowUpRightIcon}
            aria-hidden="true"
            className="text-muted group-hover:text-foreground group-focus-visible:text-foreground size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
          />
        </div>
        <Card.Title className="mx-3 line-clamp-4 self-start text-lg leading-[1.25] font-semibold tracking-tight text-balance [overflow-wrap:anywhere] @min-[45rem]/home-section:text-base @min-[58rem]/home-section:text-lg">
          {post.title}
        </Card.Title>
        <Card.Description className="text-foreground/70 mx-3 mb-5 line-clamp-3 self-start leading-[1.55] text-pretty [overflow-wrap:anywhere]">
          {post.summary?.trim() || t("fallbackSummary")}
        </Card.Description>
      </Card>
    </NextLink>
  );
}

export function FeaturedWriting() {
  const t = useTranslations("Home.writing");
  const { mode } = useResolvedThemeMode();
  const { ref, isNear } = useNearViewport<HTMLDivElement>();
  const { revealInView } = createPageReveal(useReducedMotionPreference());
  const { data, isLoading, isUninitialized, isFetching, isError, refetch } =
    useGetFeaturedPostsQuery({ page: 0, size: FEATURED_WRITING_LIMIT }, { skip: !isNear });

  const posts = data?.list;
  const isPending = isUninitialized || isLoading;

  if (!isPending && !isFetching && !isError && !posts?.length) return null;

  return (
    <Section id="writing" aria-labelledby="writing-title">
      <motion.header className={HOME_SECTION_HEADER_CENTERED} {...revealInView()}>
        <Typography
          type="body-xs"
          weight="semibold"
          className="tracking-widest text-[color:color-mix(in_srgb,var(--success)_48%,var(--foreground))] uppercase"
        >
          {t("eyebrow")}
        </Typography>
        <Typography id="writing-title" type="h2" weight="bold" className={HOME_SECTION_TITLE}>
          {t("title")}
        </Typography>
        <Typography color="muted" type="body" className={HOME_SECTION_DESCRIPTION}>
          {t("description")}
        </Typography>
      </motion.header>

      <motion.div
        ref={ref}
        className="mx-auto mt-8 max-w-[66rem] md:mt-12"
        {...revealInView(0.06, 12, { amount: 0.1 })}
      >
        {(isError || (isFetching && !isLoading && !posts?.length)) && (
          <SectionLoadError
            subject="writing"
            isRetrying={isFetching}
            hasContent={Boolean(posts?.length)}
            onRetry={() => void refetch()}
          />
        )}
        {isPending && !posts?.length ? (
          <FeaturedWritingPlaceholder />
        ) : posts?.length ? (
          <div className={WRITING_GRID} data-testid="home-writing-grid">
            {illustratedPosts(posts).map(({ post, artwork }) => (
              <WritingCard key={post.id} post={post} artwork={artwork} mode={mode} />
            ))}
          </div>
        ) : null}
        <div className="mt-6 flex justify-center md:mt-8">
          <Link className="min-h-11 gap-1.5 text-sm no-underline" href="/single">
            {t("browseAll")}
            <Link.Icon aria-hidden="true">
              <Icon icon={arrowUpRightIcon} />
            </Link.Icon>
          </Link>
        </div>
      </motion.div>
    </Section>
  );
}
