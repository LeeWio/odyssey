"use client";

import { EmptyState, ItemCard, NumberValue, Segment } from "@heroui-pro/react";
import {
  Alert,
  Button,
  Card,
  Chip,
  Description,
  Label,
  Link,
  ListBox,
  Meter,
  Pagination,
  SearchField,
  Select,
  ScrollShadow,
  Separator,
  Skeleton,
  Tag,
  TagGroup,
  Typography,
} from "@heroui/react";
import type { Key } from "react-aria-components";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDebouncedCallback } from "use-debounce";
import { Suspense, use, useEffect, useState } from "react";
import { selectIsAuthenticated } from "@/lib/features/auth";
import {
  useGetPublicColumnBySlugQuery,
  useGetPublicColumnsQuery,
  type ColumnResponse,
} from "@/lib/features/column";
import { type ReadingHistoryResponse, useGetLibraryOverviewQuery } from "@/lib/features/library";
import { useRetrieveDiscoveryQuery, useRetrieveFacetsQuery } from "@/lib/features/openapi";
import type { OpenApiComponents } from "@/lib/features/openapi/openapi.generated";
import { useGetFeaturedPostsQuery, useGetPublicPostDigestsQuery } from "@/lib/features/post";
import { parseJournalView } from "@/lib/features/post/journal-query";
import { useNearViewport } from "@/hooks/use-near-viewport";
import { useNormalizePageParam } from "@/lib/hooks/use-normalize-page-param";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { useAppSelector } from "@/lib/hooks";
import { getReadingPositionHref } from "@/lib/reading-position";
import { useRelativeTime } from "@/lib/relative-time";
import { PageContainer } from "@/components/layout/page-container";
import type { JournalReadingPick, PublicJournalInitialData } from "@/lib/features/post/server";
import { JournalMasthead, JournalStoryList, JournalStoryListSkeleton } from "./journal-editorial";
import { JournalReadingCard } from "./journal-reading-card";
import { JournalTopics, type JournalTopic } from "./journal-topics";
import {
  formatJournalDate,
  journalPageNumbers,
  journalStoryHref,
  journalStoryKey,
  type JournalStory,
} from "./journal-story";

type ArchiveFacet = OpenApiComponents["schemas"]["ArchiveFacet"];
type CategoryFacet = OpenApiComponents["schemas"]["CategoryFacet"];
type TagFacet = OpenApiComponents["schemas"]["TagFacet"];
type Story = JournalStory;

function LatestPagination({
  onPageChange,
  page,
  pages,
  isDisabled = false,
}: {
  onPageChange: (page: number) => void;
  page: number;
  pages: number;
  isDisabled?: boolean;
}) {
  const t = useTranslations("Journal");
  if (pages <= 1) return null;

  return (
    <div className="w-full">
      <Pagination aria-label={t("indexPagination")} className="justify-center">
        <Pagination.Content>
          <Pagination.Item>
            <Pagination.Previous
              isDisabled={isDisabled || page === 1}
              onPress={() => onPageChange(page - 1)}
            >
              <Pagination.PreviousIcon />
              <span>{t("previous")}</span>
            </Pagination.Previous>
          </Pagination.Item>
          <Pagination.Item className="sm:hidden">
            <Typography type="body-xs">{t("pageOf", { page, pages })}</Typography>
          </Pagination.Item>
          {journalPageNumbers(page, pages).map((item, index) =>
            item === "ellipsis" ? (
              <Pagination.Item className="hidden sm:flex" key={`ellipsis-${index}`}>
                <Pagination.Ellipsis />
              </Pagination.Item>
            ) : (
              <Pagination.Item className="hidden sm:flex" key={item}>
                <Pagination.Link
                  isDisabled={isDisabled}
                  isActive={item === page}
                  onPress={() => onPageChange(item)}
                >
                  {item}
                </Pagination.Link>
              </Pagination.Item>
            )
          )}
          <Pagination.Item>
            <Pagination.Next
              isDisabled={isDisabled || page === pages}
              onPress={() => onPageChange(page + 1)}
            >
              <span>{t("next")}</span>
              <Pagination.NextIcon />
            </Pagination.Next>
          </Pagination.Item>
        </Pagination.Content>
      </Pagination>
    </div>
  );
}

function ContinueReading({ entries }: { entries: ReadingHistoryResponse[] }) {
  const t = useTranslations("Journal");
  const formatRelativeTime = useRelativeTime();
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="continue-reading-title" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <Typography id="continue-reading-title" type="h2" weight="semibold">
          {t("yourReading")}
        </Typography>
        <Link className="shrink-0" href="/library">
          {t("library")}
          <Link.Icon />
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        {entries.slice(0, 4).map(({ lastReadAt, post, positionAnchor, currentProgressPercent }) => (
          <ItemCard key={post.id} variant="transparent">
            <ItemCard.Content>
              <ItemCard.Title>
                <Link
                  className="max-w-full wrap-anywhere"
                  href={getReadingPositionHref(post.slug, positionAnchor)}
                >
                  {post.title}
                </Link>
              </ItemCard.Title>
              <ItemCard.Description>{formatRelativeTime(lastReadAt)}</ItemCard.Description>
            </ItemCard.Content>
            <ItemCard.Action className="w-28">
              <Meter
                aria-label={t("readingProgress", { title: post.title })}
                size="sm"
                value={currentProgressPercent}
              >
                <Meter.Track>
                  <Meter.Fill />
                </Meter.Track>
              </Meter>
            </ItemCard.Action>
          </ItemCard>
        ))}
      </div>
    </section>
  );
}

export function BlogIndex({
  initialData,
  readingPicks,
}: {
  initialData: PublicJournalInitialData;
  readingPicks: Promise<JournalReadingPick[]> | null;
}) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const { searchParams, updateQuery } = useQueryState();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { query, showOverview } = parseJournalView((key) => searchParams.get(key));
  const { categoryId: selectedCategoryId, page: latestPage } = query;
  const normalizedQuery = query.keyword ?? "";
  const [searchDraft, setSearchDraft] = useState(() => ({
    source: normalizedQuery,
    value: normalizedQuery,
  }));
  if (searchDraft.source !== normalizedQuery) {
    setSearchDraft({ source: normalizedQuery, value: normalizedQuery });
  }
  const searchValue = searchDraft.source === normalizedQuery ? searchDraft.value : normalizedQuery;
  const isDebouncingSearch = searchValue.trim() !== normalizedQuery;
  const requestedLatestPage = latestPage + 1;
  const hasArchiveFilters = Boolean(normalizedQuery || selectedCategoryId || isDebouncingSearch);
  const overview = showOverview && !isDebouncingSearch;
  const hasInitialLatest = Boolean(initialData.latest);
  const hasInitialFeatured = overview && Boolean(initialData.featured);
  const { ref: discoveryRef, isNear: isDiscoveryNear } = useNearViewport<HTMLDivElement>("150px");
  const discoveryQuery = useRetrieveDiscoveryQuery(undefined, {
    skip: !overview || !isDiscoveryNear,
  });
  const facetsQuery = useRetrieveFacetsQuery();
  const featuredQuery = useGetFeaturedPostsQuery(
    { page: 0, size: 8 },
    { skip: !overview || hasInitialFeatured || !isDiscoveryNear }
  );
  const latestQuery = useGetPublicPostDigestsQuery(query, {
    skip: isDebouncingSearch || hasInitialLatest,
    refetchOnMountOrArgChange: true,
  });
  const latestData = hasInitialLatest
    ? initialData.latest
    : isDebouncingSearch
      ? undefined
      : latestQuery.currentData;
  const isAdjustingPage =
    !latestQuery.isFetching &&
    !!latestData &&
    requestedLatestPage > Math.max(1, latestData.totalPages);
  const latestLoading =
    isDebouncingSearch ||
    isAdjustingPage ||
    (!hasInitialLatest && latestQuery.isLoading) ||
    (latestQuery.isFetching && !latestData);
  useNormalizePageParam(
    requestedLatestPage,
    latestData && !latestQuery.isFetching ? latestData.totalPages : undefined
  );
  const columnsQuery = useGetPublicColumnsQuery(undefined, {
    skip: !overview,
  });
  const libraryQuery = useGetLibraryOverviewQuery(undefined, { skip: !isAuthenticated });

  const updateArchiveSearch = (changes: Record<string, string | undefined>) => {
    updateQuery(changes, { pathname: "/single", scroll: false });
  };
  const updateSearch = useDebouncedCallback((value: string) => {
    updateArchiveSearch({ q: value.trim() || undefined, page: undefined });
  }, 300);

  useEffect(() => () => updateSearch.cancel(), [normalizedQuery, updateSearch]);

  const discoveryData = discoveryQuery.data;
  const featuredPosts = hasInitialFeatured
    ? (initialData.featured?.list ?? [])
    : (featuredQuery.data?.list ?? []);
  const latestPool = latestLoading ? [] : (latestData?.list ?? []);
  const categories = (facetsQuery.data?.categories ?? []).filter(
    (category): category is CategoryFacet & { id: number; name: string } =>
      category.id != null && Boolean(category.name) && (category.count ?? 0) > 0
  );
  const topics = categories
    .filter((category): category is JournalTopic => Boolean(category.slug))
    .slice(0, 6);
  const tags = (facetsQuery.data?.tags ?? []).filter(
    (tag): tag is TagFacet & { id: number; name: string } =>
      tag.id != null && Boolean(tag.name) && (tag.count ?? 0) > 0
  );
  const archives = (facetsQuery.data?.archives ?? []).filter(
    (facet): facet is ArchiveFacet & { year: number } =>
      typeof facet.year === "number" && (facet.count ?? 0) > 0
  );
  const essayCount = hasArchiveFilters
    ? (latestData?.total ?? 0)
    : (facetsQuery.data?.totalPublishedCount ?? latestData?.total ?? 0);
  const trending = discoveryData?.trending ?? [];
  const mostRead = discoveryData?.mostRead ?? [];

  const latestSlugs = new Set(latestPool.map((post) => post.slug));
  const extraFeatured = featuredPosts.filter((post) => post.slug && !latestSlugs.has(post.slug));

  return (
    <PageContainer className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-10 pt-20 pb-16 sm:gap-14 sm:pt-24 lg:gap-16 lg:pt-32">
      <JournalMasthead>
        <div
          role="search"
          aria-label={t("searchArticles")}
          className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-[min(46%,32rem)] lg:shrink-0"
        >
          <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_minmax(7rem,32%)] items-center gap-2 sm:gap-3">
            <SearchField
              className="min-w-0"
              name="article-search"
              value={searchValue}
              onChange={(value) => {
                setSearchDraft({ source: normalizedQuery, value });
                updateSearch(value);
              }}
            >
              <Label className="sr-only">{t("searchArticles")}</Label>
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input className="min-w-0" placeholder={t("searchArticles")} />
                {searchValue ? <SearchField.ClearButton aria-label={t("clearSearch")} /> : null}
              </SearchField.Group>
            </SearchField>
            <Select
              className="min-w-0"
              isDisabled={categories.length === 0}
              placeholder={t("allTopics")}
              value={selectedCategoryId ? String(selectedCategoryId) : "all"}
              onChange={(key) => {
                updateSearch.cancel();
                updateArchiveSearch({
                  q: searchValue.trim() || undefined,
                  category: key && key !== "all" ? String(key) : undefined,
                  page: undefined,
                });
              }}
            >
              <Label className="sr-only">{t("filterTopics")}</Label>
              <Select.Trigger>
                <Select.Value className="min-w-0 truncate" />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover className="min-w-52" placement="bottom end">
                <ListBox>
                  <ListBox.Item id="all" textValue={t("allTopics")}>
                    <Label>{t("allTopics")}</Label>
                  </ListBox.Item>
                  {categories.map((category) => (
                    <ListBox.Item
                      key={category.id}
                      id={String(category.id)}
                      textValue={category.name}
                    >
                      <Label className="min-w-0 wrap-anywhere">{category.name}</Label>
                      <Chip size="sm" variant="soft" className="ms-auto shrink-0">
                        {category.count?.toLocaleString(locale)}
                      </Chip>
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
          {hasArchiveFilters ? (
            <Button
              variant="ghost"
              onPress={() => {
                updateSearch.cancel();
                setSearchDraft({ source: normalizedQuery, value: "" });
                updateArchiveSearch({ q: undefined, category: undefined, page: undefined });
              }}
            >
              {t("clearFilters")}
            </Button>
          ) : null}
        </div>
      </JournalMasthead>

      <section
        aria-labelledby="latest-title"
        aria-busy={latestLoading || latestQuery.isFetching}
        className="flex min-w-0 flex-col gap-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <Typography
            id="latest-title"
            type="h2"
            className="min-w-0 scroll-mt-20 text-2xl wrap-anywhere sm:text-3xl"
          >
            {normalizedQuery
              ? t("searchResults")
              : selectedCategoryId
                ? (categories.find((category) => category.id === selectedCategoryId)?.name ??
                  t("searchResults"))
                : t(overview ? "newStories" : "allStories")}
          </Typography>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {!latestLoading && !latestQuery.isError && !overview ? (
              <Typography aria-live="polite" type="body-sm" className="tabular-nums">
                {t("indexArticleCount", { count: essayCount })}
              </Typography>
            ) : null}
            {overview ? (
              <Link href="/single?view=all" className="gap-2">
                {t("allStories")}
                {latestData ? (
                  <Chip variant="soft" size="sm" className="tabular-nums">
                    {essayCount.toLocaleString(locale)}
                  </Chip>
                ) : null}
                <Link.Icon />
              </Link>
            ) : (
              <Link href="/single">
                {t("backToOverview")}
                <Link.Icon />
              </Link>
            )}
          </div>
        </div>
        {latestLoading ? (
          <JournalStoryListSkeleton showLeads={overview} />
        ) : latestQuery.isError ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{t("latestFailed")}</Alert.Title>
              <Alert.Description>{t("latestFailedHint")}</Alert.Description>
            </Alert.Content>
            <Button
              isDisabled={latestQuery.isFetching}
              variant="outline"
              onPress={() => void latestQuery.refetch()}
            >
              {t("tryAgain")}
            </Button>
            {latestPage > 0 ? (
              <Button
                variant="secondary"
                onPress={() =>
                  updateArchiveSearch({
                    page: latestPage === 1 ? undefined : String(latestPage),
                    ...(!hasArchiveFilters && { view: "all" }),
                  })
                }
              >
                {t("previous")}
              </Button>
            ) : null}
          </Alert>
        ) : latestPool.length > 0 ? (
          <div className="flex min-w-0 flex-col gap-4">
            <JournalStoryList posts={latestPool} showLeads={overview} />
            {!overview && (
              <LatestPagination
                page={latestPage + 1}
                pages={Math.max(1, latestData?.totalPages ?? 1)}
                isDisabled={latestQuery.isFetching}
                onPageChange={(page) => {
                  updateQuery(
                    {
                      page: page <= 1 ? undefined : String(page),
                      ...(!hasArchiveFilters && { view: "all" }),
                    },
                    { pathname: "/single", scroll: true }
                  );
                }}
              />
            )}
          </div>
        ) : (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Title>
                {t(hasArchiveFilters ? "noResultsTitle" : "emptyTitle")}
              </EmptyState.Title>
              <EmptyState.Description>
                {t(hasArchiveFilters ? "noResultsDescription" : "emptyDescription")}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        )}
      </section>
      {overview ? <JournalTopics topics={topics} isLoading={facetsQuery.isLoading} /> : null}
      <ContinueReading entries={libraryQuery.data?.continueReading ?? []} />
      {overview ? (
        <Suspense fallback={<Skeleton className="h-64" />}>
          <Collections
            readingPicks={readingPicks}
            columns={(columnsQuery.data ?? []).filter(
              (c) => c.isPublished && (c.postsCount > 0 || c.posts.length > 0)
            )}
          />
        </Suspense>
      ) : null}
      <div ref={discoveryRef} className="flex min-w-0 flex-col gap-8">
        {overview && (extraFeatured.length > 0 || mostRead.length + trending.length > 0) ? (
          <section className="flex min-w-0 flex-col gap-5" aria-labelledby="more-reading-title">
            <Typography type="h2" id="more-reading-title" className="text-2xl sm:text-3xl">
              {t("moreReading")}
            </Typography>
            <div className="grid min-w-0 gap-8 md:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] lg:gap-16">
              <MoreFeaturedStories posts={extraFeatured} />
              <AttentionCard mostRead={mostRead} trending={trending} />
            </div>
          </section>
        ) : null}
        {overview && featuredQuery.isError ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{t("featuredUnavailable")}</Alert.Title>
              <Alert.Description>{t("featuredUnavailableHint")}</Alert.Description>
            </Alert.Content>
            <Button variant="outline" onPress={() => void featuredQuery.refetch()}>
              {t("tryAgain")}
            </Button>
          </Alert>
        ) : null}

        <Separator />
        {overview && tags.length ? <TagList tags={tags.slice(0, 10)} /> : null}
        <nav
          aria-label={t("browseArchive")}
          className="flex flex-wrap items-center gap-x-5 gap-y-3"
        >
          <Link href="/archive">{t("viewArchive")}</Link>
          <YearList archives={archives} />
          <Link href="/single/categories">{t("topics")}</Link>
          <Link href="/single/authors">{t("authors")}</Link>
          <Link href="/library">{t("library")}</Link>
        </nav>
      </div>
    </PageContainer>
  );
}

function AttentionCard({ mostRead, trending }: { mostRead: Story[]; trending: Story[] }) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const router = useRouter();
  const panels = [
    trending.length > 0 ? { id: "trending", posts: trending, title: t("trending") } : null,
    mostRead.length > 0 ? { id: "most-read", posts: mostRead, title: t("mostRead") } : null,
  ].filter((panel) => panel != null);
  const [selected, setSelected] = useState<Key>(panels[0]?.id ?? "trending");
  const active = panels.find((panel) => panel.id === selected) ?? panels[0];
  if (!active) return null;

  return (
    <Card variant="transparent" className="min-w-0 p-0">
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-3">
        <Segment
          aria-label={t("attention")}
          selectedKey={selected}
          size="sm"
          onSelectionChange={setSelected}
        >
          {trending.length > 0 ? <Segment.Item id="trending">{t("trending")}</Segment.Item> : null}
          {mostRead.length > 0 ? <Segment.Item id="most-read">{t("mostRead")}</Segment.Item> : null}
        </Segment>
        <Link
          className="shrink-0"
          href={active.id === "most-read" ? "/single/reading/most" : "/single/reading/week"}
        >
          {t("all")}
        </Link>
      </Card.Header>
      <Card.Content>
        <ListBox
          aria-label={active.title}
          selectionMode="none"
          onAction={(key) => {
            const post = active.posts.find((item) => journalStoryKey(item) === String(key));
            if (post) router.push(journalStoryHref(post));
          }}
        >
          {active.posts.slice(0, 4).map((post, index) => {
            const title = post.title || t("untitledStory");
            const category = post.category?.name;

            return (
              <ListBox.Item
                key={journalStoryKey(post)}
                className="items-start"
                id={journalStoryKey(post)}
                textValue={title}
              >
                <span className="w-4 shrink-0 tabular-nums">{index + 1}</span>
                <span className="flex min-w-0 flex-col">
                  <Label className="line-clamp-2 w-full wrap-anywhere whitespace-normal">
                    {title}
                  </Label>
                  <Description>
                    {category ? `${category} · ` : null}
                    <NumberValue locale={locale} notation="compact" value={post.views ?? 0}>
                      {(formatted) => t("views", { count: formatted })}
                    </NumberValue>
                  </Description>
                </span>
              </ListBox.Item>
            );
          })}
        </ListBox>
      </Card.Content>
    </Card>
  );
}

function YearList({ archives }: { archives: Array<ArchiveFacet & { year: number }> }) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const years = [
    ...archives
      .reduce((totals, facet) => {
        totals.set(facet.year, (totals.get(facet.year) ?? 0) + (facet.count ?? 0));
        return totals;
      }, new Map<number, number>())
      .entries(),
  ]
    .filter(([, count]) => count > 0)
    .sort(([left], [right]) => right - left);

  if (years.length === 0) return null;

  return years.map(([year, count]) => (
    <Link
      key={year}
      href={`/single/years/${year}`}
      aria-label={t("yearEssays", { year, count: count.toLocaleString(locale) })}
      className="tabular-nums"
    >
      {year}
    </Link>
  ));
}

function TagList({ tags }: { tags: Array<TagFacet & { id: number; name: string }> }) {
  const t = useTranslations("Journal");
  const locale = useLocale();
  const router = useRouter();
  if (tags.length === 0) return null;

  return (
    <Card variant="transparent" className="min-w-0 p-0">
      <Card.Header className="flex-row items-center justify-between">
        <Card.Title>{t("tags")}</Card.Title>
        <Link href="/single/tags">{t("allTags")}</Link>
      </Card.Header>
      <Card.Content>
        <TagGroup
          aria-label={t("tags")}
          selectionMode="single"
          size="sm"
          onSelectionChange={(keys) => {
            if (keys === "all") return;
            const key = [...keys][0];
            if (key == null) return;
            const tag = tags.find((item) => String(item.id) === String(key));
            if (tag?.slug) router.push(`/single/tags/${encodeURIComponent(tag.slug)}`);
          }}
        >
          <TagGroup.List className="flex-wrap">
            {tags.map((tag) => (
              <Tag key={tag.id} id={String(tag.id)} textValue={tag.name} className="max-w-full">
                <span className="truncate">{tag.name}</span>
                <span className="shrink-0">{(tag.count ?? 0).toLocaleString(locale)}</span>
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>
      </Card.Content>
    </Card>
  );
}

function StoryLinks({ posts }: { posts: Story[] }) {
  const t = useTranslations("Journal");
  return (
    <ul className="flex min-w-0 list-none flex-col gap-4">
      {posts.map((post) => (
        <li key={journalStoryKey(post)} className="min-w-0">
          <Link className="w-full justify-between gap-3" href={journalStoryHref(post)}>
            <span className="min-w-0 wrap-anywhere">{post.title || t("untitledStory")}</span>
            <Link.Icon />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Collections({
  columns,
  readingPicks,
}: {
  columns: ColumnResponse[];
  readingPicks: Promise<JournalReadingPick[]> | null;
}) {
  const t = useTranslations("Journal");
  const picks = readingPicks ? use(readingPicks) : [];
  if (!picks.length && !columns.length) return null;
  return (
    <section aria-labelledby="columns-title" className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Typography id="columns-title" type="h2" className="text-2xl sm:text-3xl">
          {t(
            !picks.length ? "indexColumns" : !columns.length ? "readingPicks.title" : "collections"
          )}
        </Typography>
        {columns.length > 0 && (
          <Link href="/columns">
            {t("viewAllColumns")}
            <Link.Icon />
          </Link>
        )}
      </div>
      <div
        className={`grid min-w-0 gap-5 ${picks.length && columns.length ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""}`}
      >
        {picks.length > 0 && <JournalReadingCard picks={picks} />}
        {columns.length > 0 && <ColumnDecks columns={columns} />}
      </div>
    </section>
  );
}

function ColumnDecks({ columns }: { columns: ColumnResponse[] }) {
  const t = useTranslations("Journal");
  const locale = useLocale();

  const [selected, setSelected] = useState<Key>(columns[0]?.slug ?? "");
  const active = columns.find((column) => column.slug === selected) ?? columns[0];
  const detail = useGetPublicColumnBySlugQuery(active?.slug ?? "", { skip: !active });
  if (!active) return null;

  const column = detail.currentData ?? active;
  const updated = column.posts
    .map((post) => post.publishedAt)
    .reduce<string | null>(
      (latest, value) => (value && (!latest || value > latest) ? value : latest),
      null
    );

  return (
    <Card className="min-w-0 gap-4 sm:p-6">
      {columns.length > 1 ? (
        <ScrollShadow hideScrollBar orientation="horizontal">
          <Segment
            aria-label={t("indexColumns")}
            className="w-max"
            selectedKey={active.slug}
            onSelectionChange={setSelected}
          >
            {columns.map((deck) => (
              <Segment.Item id={deck.slug} key={deck.slug}>
                {deck.name}
              </Segment.Item>
            ))}
          </Segment>
        </ScrollShadow>
      ) : null}

      <Card.Header className="gap-2">
        {columns.length === 1 && (
          <Card.Title className="text-lg wrap-anywhere">
            {column.name || t("untitledColumn")}
          </Card.Title>
        )}
        {column.description ? (
          <Card.Description className="text-foreground/80 line-clamp-3 wrap-anywhere">
            {column.description}
          </Card.Description>
        ) : null}
        <Typography type="body-xs" color="muted">
          {[
            t("essays", { count: column.postsCount.toLocaleString(locale) }),
            updated ? t("updated", { date: formatJournalDate(updated, locale, "") }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Typography>
      </Card.Header>
      {column.posts.length > 0 ? (
        <Card.Content className="gap-4">
          <Separator />
          <StoryLinks posts={column.posts.slice(0, 2)} />
        </Card.Content>
      ) : detail.isLoading ? (
        <Skeleton className="h-16 w-full" aria-label={t("loadingStories")} />
      ) : null}
      <Card.Footer>
        <Link href={"/columns/" + encodeURIComponent(column.slug)}>
          {t("viewColumn")}
          <Link.Icon />
        </Link>
      </Card.Footer>
    </Card>
  );
}

function MoreFeaturedStories({ posts }: { posts: Story[] }) {
  const [expanded, setExpanded] = useState(false);
  const t = useTranslations("Journal");
  if (posts.length === 0) return null;

  return (
    <section aria-labelledby="featured-band-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <Typography id="featured-band-title" type="h3" className="text-lg">
          {t("featuredStories")}
        </Typography>
        {posts.length > 4 && (
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={expanded}
            onPress={() => setExpanded(!expanded)}
          >
            {t(expanded ? "showLess" : "moreFeaturedStories")}
          </Button>
        )}
      </div>
      <ul className="flex min-w-0 flex-col gap-4">
        {posts.slice(0, expanded ? posts.length : 4).map((post) => (
          <li key={journalStoryKey(post)}>
            <Link href={journalStoryHref(post)} className="flex w-full justify-between gap-4">
              <span className="flex min-w-0 flex-col gap-1">
                <span className="line-clamp-2 wrap-anywhere">
                  {post.title || t("untitledStory")}
                </span>
                {post.category?.name && (
                  <span className="text-muted text-sm wrap-anywhere">{post.category.name}</span>
                )}
              </span>
              <Link.Icon />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
