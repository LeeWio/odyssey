"use client";

import { EmptyState, NumberValue } from "@heroui-pro/react";
import { Button, Link, Skeleton } from "@heroui/react";
import { useLocale, useTranslations } from "next-intl";
import { use } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { ESSAY_GRID, EssayGrid, EssayPagination } from "@/features/blog/catalog-entries";

import { useGetPublicPostsQuery } from "@/lib/features/post";
import { useGetPublicTagsQuery } from "@/lib/features/tag";
import { useNormalizePageParam } from "@/lib/hooks/use-normalize-page-param";
import { useQueryState } from "@/lib/hooks/use-query-state";

import { parsePageParam } from "@/lib/utils/pagination";

const PAGE_SIZE = 8;

export default function TagPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const t = useTranslations("Journal");
  const locale = useLocale();
  const { searchParams, updateQuery } = useQueryState();
  const page = parsePageParam(searchParams.get("page"));
  const tags = useGetPublicTagsQuery();
  const tag = (tags.data ?? []).find((item) => item.slug === decodeURIComponent(slug));
  const posts = useGetPublicPostsQuery(
    { page: page - 1, size: PAGE_SIZE, tagId: tag?.id },
    { skip: !tag }
  );
  const results = posts.currentData;
  useNormalizePageParam(page, results?.totalPages);

  return (
    <PageContainer className="flex flex-col gap-8 pt-28 pb-24 lg:pt-32">
      <PageHeader title={tag?.name ?? decodeURIComponent(slug)} description={t("tagTitle")}>
        <Link className="text-sm no-underline" href="/single/tags">
          {t("allTags")}
          <Link.Icon />
        </Link>
        {results ? (
          <span className="text-muted text-sm tabular-nums">
            <NumberValue locale={locale} value={results.total}>
              {(formatted) => t("categoryEssays", { count: formatted })}
            </NumberValue>
          </span>
        ) : null}
      </PageHeader>

      {(tags.isFetching && !tags.data) || (posts.isFetching && !results) ? (
        <div className={ESSAY_GRID} aria-busy="true">
          {Array.from({ length: PAGE_SIZE }, (_, index) => (
            <Skeleton key={index} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : tags.isError || posts.isError ? (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Title>{t("latestFailed")}</EmptyState.Title>
            <EmptyState.Description>{t("latestFailedHint")}</EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                if (tags.isError) void tags.refetch();
                if (tag && posts.isError) void posts.refetch();
              }}
            >
              {t("tryAgain")}
            </Button>
          </EmptyState.Content>
        </EmptyState>
      ) : !tag || (results?.list.length ?? 0) === 0 ? (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Title>{t("tagMissing")}</EmptyState.Title>
          </EmptyState.Header>
          <EmptyState.Content>
            <Link href="/single">{t("title")}</Link>
          </EmptyState.Content>
        </EmptyState>
      ) : (
        <>
          <EssayGrid posts={results?.list ?? []} />
          <EssayPagination
            onPageChange={(nextPage) => {
              updateQuery({ page: nextPage <= 1 ? null : String(nextPage) }, { scroll: true });
            }}
            page={page}
            pages={results?.totalPages ?? 0}
          />
        </>
      )}
    </PageContainer>
  );
}
