"use client";

import { EmptyState } from "@heroui-pro/react";
import { Button, Pagination, Skeleton, Typography } from "@heroui/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { PageFrame } from "@/components/layout/page-frame";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressMeter, StatusMeter } from "@/components/life-list/progress-meter";
import {
  PUBLIC_LIFE_LIST_PAGE_SIZE,
  useGetPublicLifeListCategoriesQuery,
  useGetPublicLifeListQuery,
  type LifeListCategoryResponse,
  type LifeListPageResponse,
  type LifeListStatus,
} from "@/lib/features/life-list";

const STATUSES: LifeListStatus[] = ["planned", "in_progress", "completed", "abandoned"];

function FilterButton({
  active,
  onPress,
  children,
}: {
  active: boolean;
  onPress: () => void;
  children: string;
}) {
  return (
    <Button
      size="sm"
      variant={active ? "primary" : "tertiary"}
      onPress={onPress}
      aria-pressed={active}
    >
      {children}
    </Button>
  );
}

export function LifeListPage({
  initialPage,
  initialCategories,
}: {
  initialPage: LifeListPageResponse | null;
  initialCategories: LifeListCategoryResponse[];
}) {
  const t = useTranslations("LifeList");
  const [pageIndex, setPageIndex] = useState(0);
  const [category, selectCategory] = useState<string | undefined>();
  const [status, selectStatus] = useState<LifeListStatus | undefined>();
  const filtered = Boolean(category || status);

  const useInitialPage = !filtered && pageIndex === 0 && initialPage != null;

  function setCategory(value?: string) {
    selectCategory(value);
    setPageIndex(0);
  }

  function setStatus(value?: LifeListStatus) {
    selectStatus(value);
    setPageIndex(0);
  }

  const categoriesQuery = useGetPublicLifeListCategoriesQuery(undefined, {
    skip: initialCategories.length > 0,
  });
  const listQuery = useGetPublicLifeListQuery(
    { category, status, page: pageIndex, size: PUBLIC_LIFE_LIST_PAGE_SIZE },
    { skip: useInitialPage }
  );

  const categories = categoriesQuery.data ?? initialCategories;
  const page = useInitialPage ? initialPage : listQuery.currentData;
  const failed = !page && listQuery.isError && !listQuery.isFetching;
  const isLoading = !page && !failed;

  const items = page?.list ?? [];
  // The summary always counts the full public list, including during a filter change.
  const summary = page?.summary ?? initialPage?.summary;

  const statusChips = useMemo(
    () =>
      STATUSES.map((value) => ({
        value,
        label: t(`status.${value}`),
      })),
    [t]
  );

  return (
    <PageFrame className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <PageHeader title={t("title")} description={t("subtitle")}>
        <Typography color="muted" className="text-sm">
          {t("pace")}
        </Typography>
        {summary ? (
          <ProgressMeter
            completed={summary.completed}
            label={t("progress", { completed: summary.completed, total: summary.total })}
            total={summary.total}
          />
        ) : null}
      </PageHeader>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("allCategories")}>
          <FilterButton active={!category} onPress={() => setCategory(undefined)}>
            {t("allCategories")}
          </FilterButton>
          {categories.map((item) => (
            <FilterButton
              key={item.id}
              active={category === item.slug}
              onPress={() => setCategory(item.slug)}
            >
              {item.name}
            </FilterButton>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("allStatuses")}>
          <FilterButton active={!status} onPress={() => setStatus(undefined)}>
            {t("allStatuses")}
          </FilterButton>
          {statusChips.map((item) => (
            <FilterButton
              key={item.value}
              active={status === item.value}
              onPress={() => setStatus(item.value)}
            >
              {item.label}
            </FilterButton>
          ))}
        </div>
      </div>

      {pageIndex > 0 || (page?.totalPages ?? 0) > 1 ? (
        <Pagination aria-label={t("pagination")} size="sm">
          <Pagination.Content>
            <Pagination.Item>
              <Pagination.Previous
                aria-label={t("previous")}
                isDisabled={pageIndex === 0}
                onPress={() => setPageIndex(pageIndex - 1)}
              >
                <Pagination.PreviousIcon />
                {t("previous")}
              </Pagination.Previous>
            </Pagination.Item>
            <Pagination.Item>
              <span className="mx-2 text-sm tabular-nums" aria-live="polite">
                {t("pageNumber", { page: pageIndex + 1 })}
              </span>
            </Pagination.Item>
            <Pagination.Item>
              <Pagination.Next
                aria-label={t("next")}
                isDisabled={!page || pageIndex + 1 >= page.totalPages}
                onPress={() => setPageIndex(pageIndex + 1)}
              >
                {t("next")}
                <Pagination.NextIcon />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.Content>
        </Pagination>
      ) : null}

      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : null}

      {failed ? (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Title>{t("loadError")}</EmptyState.Title>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button size="sm" variant="outline" onPress={() => listQuery.refetch()}>
              {t("retry")}
            </Button>
          </EmptyState.Content>
        </EmptyState>
      ) : null}

      {!isLoading && !failed && items.length === 0 ? (
        <EmptyState>
          <EmptyState.Title>{filtered ? t("noResults") : t("empty")}</EmptyState.Title>
        </EmptyState>
      ) : null}

      <ol className="flex flex-col">
        {items.map((item) => (
          <li key={item.id} className="border-border border-b">
            <Link
              href={`/life-list/${item.number}`}
              className="hover:bg-default/40 focus-visible:ring-accent flex items-baseline gap-4 rounded-lg px-1 py-4 transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="text-muted w-10 shrink-0 text-sm tabular-nums">{item.number}</span>
              <span className="min-w-0 flex-1">
                <span className="text-foreground block text-base">{item.title}</span>
                {item.description ? (
                  <span className="text-muted mt-1 line-clamp-1 block text-sm">
                    {item.description}
                  </span>
                ) : null}
              </span>
              <span className="text-muted hidden shrink-0 text-sm sm:block">
                {item.category?.name}
              </span>
              <span className="hidden w-24 shrink-0 sm:block">
                <StatusMeter label={t(`status.${item.status}`)} status={item.status} />
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </PageFrame>
  );
}
