"use client";

import { useContext } from "react";
import { motion } from "motion/react";
import {
  ActivityReducedMotion,
  ActivitySwap,
  TimelineTransition,
  activityReveal,
} from "./contributions/activity-motion";
import { ChevronLeft, ChevronRight } from "@/components/icons/gravity";
import { useGetGitHubActivityQuery, type GitHubActivityResponse } from "@/lib/features/github";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { Button, ButtonGroup, Separator, Skeleton, Typography } from "@heroui/react";
import { useLocale, useTranslations } from "next-intl";
import { formatActivityPeriod } from "./github-activity-format";
import { RepositoryActivity } from "./repository-activity";

type MonthlyActivityProps = {
  current: GitHubActivityResponse;
  direction: number;
  month: string;
  months: string[];
  onMonthChange: (value: string) => void;
};

export function MonthlyActivity({
  current,
  direction,
  month,
  months,
  onMonthChange,
}: MonthlyActivityProps) {
  const reduced = useContext(ActivityReducedMotion);
  const locale = useLocale();
  const t = useTranslations("Home.lately");
  const isCurrent = current.month === month;
  const { currentData, isFetching, refetch } = useGetGitHubActivityQuery(month, {
    skip: isCurrent,
    refetchOnMountOrArgChange: 3600,
  });
  const activity = isCurrent ? current : currentData;
  const index = months.indexOf(month);
  const previous = months[index - 1];
  const next = months[index + 1];
  const loading = !isCurrent && isFetching && !activity;
  const unavailable = !activity?.available || activity.month !== month;
  const empty =
    activity &&
    !activity.totalCommits &&
    !activity.totalIssues &&
    !activity.totalReviews &&
    !activity.latestMergedPullRequest;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <motion.div
        {...activityReveal(reduced, 0.04, 7)}
        className="flex items-center gap-1 sm:gap-3"
      >
        <div className="relative min-w-0 whitespace-nowrap" aria-live="polite">
          <ActivitySwap state={month} direction={direction}>
            <Typography type="body-sm" weight="semibold" role="heading" aria-level={3}>
              {formatActivityPeriod(month, locale, current.periodLabel)}
            </Typography>
          </ActivitySwap>
        </div>
        <div className="min-w-0 flex-1">
          <Separator />
        </div>
        {months.length > 1 && (
          <ButtonGroup size="sm" variant="tertiary" aria-label={t("changeMonth")}>
            <Button
              isIconOnly
              aria-label={t("previousMonth")}
              isDisabled={!previous}
              onPress={() => onMonthChange(previous)}
            >
              <ChevronLeft />
            </Button>
            <Button isDisabled={isCurrent} onPress={() => onMonthChange(current.month)}>
              {t("currentMonth")}
            </Button>
            <Button
              isIconOnly
              aria-label={t("nextMonth")}
              isDisabled={!next}
              onPress={() => onMonthChange(next)}
            >
              <ChevronRight />
            </Button>
          </ButtonGroup>
        )}
      </motion.div>
      <TimelineTransition
        state={loading ? "loading" : unavailable ? "error" : empty ? "empty" : month}
        direction={direction}
        loading={loading}
      >
        {loading ? (
          <div role="status" className="grid gap-4">
            <span className="sr-only">{t("loadingGithub")}</span>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : unavailable ? (
          <EmptyState role="status">
            <EmptyState.Header>
              <EmptyState.Title>{t("githubUnavailable")}</EmptyState.Title>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button
                size="sm"
                variant="secondary"
                onPress={() => {
                  void refetch();
                }}
              >
                {t("retry")}
              </Button>
            </EmptyState.Content>
          </EmptyState>
        ) : empty ? (
          <EmptyState role="status">
            <EmptyState.Header>
              <EmptyState.Title>{t("emptyMonth")}</EmptyState.Title>
            </EmptyState.Header>
          </EmptyState>
        ) : (
          <RepositoryActivity activity={activity} />
        )}
      </TimelineTransition>
    </div>
  );
}
