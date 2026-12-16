"use client";

import { MotionChip, MotionTypography } from "@/components/ui";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import {
  ActivityReducedMotion,
  ActivitySwap,
  activityReveal,
} from "./contributions/activity-motion";
import { useNearViewport } from "@/hooks/use-near-viewport";
import { Section } from "@/components/layout/section";
import { useGetGitHubActivityQuery, type GitHubActivityResponse } from "@/lib/features/github";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { Card, Chip, Skeleton, Typography } from "@heroui/react";
import { useTimeout } from "@mantine/hooks";
import { useEffect, useState } from "react";
import ContributionCalendar from "./contributions/contribution-calendar";
import {
  activityRefreshInterval,
  readActivitySnapshot,
  saveActivitySnapshot,
} from "./contributions/activity-cache";
import { useTranslations } from "next-intl";
import {
  HOME_SECTION_CONTENT,
  HOME_SECTION_DESCRIPTION,
  HOME_SECTION_HEADER_CENTERED,
  HOME_SECTION_TITLE,
} from "./layout";
import { MonthlyActivity } from "./monthly-activity";

export function LatelySection() {
  const t = useTranslations("Home.lately");
  const reduced = useReducedMotionPreference();
  const { ref, isNear } = useNearViewport<HTMLElement>();
  return (
    <Section id="lately" aria-labelledby="lately-title">
      <header className={HOME_SECTION_HEADER_CENTERED}>
        <Typography id="lately-title" type="h2" weight="bold" className={HOME_SECTION_TITLE}>
          {t("sectionTitle")}
        </Typography>
        <Typography type="body" color="muted" className={HOME_SECTION_DESCRIPTION}>
          {t("sectionDescription")}
        </Typography>
        <div className="mt-4">
          <Chip size="sm" variant="soft">
            {t("trackBadge")}
          </Chip>
        </div>
      </header>

      <EmptyState className="mt-4">
        <EmptyState.Header>
          <EmptyState.Title>{t("placeholderTitle")}</EmptyState.Title>
          <EmptyState.Description>{t("placeholderDescription")}</EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>

      <section
        ref={ref}
        aria-labelledby="github-activity-title"
        className={`${HOME_SECTION_CONTENT} flex min-w-0 flex-col items-center gap-6`}
      >
        <header className={HOME_SECTION_HEADER_CENTERED}>
          <MotionTypography
            {...activityReveal(reduced, 0, 12)}
            id="github-activity-title"
            type="h2"
            weight="bold"
            align="center"
            className={`${HOME_SECTION_TITLE} scroll-mt-24`}
          >
            {t("buildTitle")}
          </MotionTypography>
          <MotionTypography
            {...activityReveal(reduced, 0.05, 9)}
            type="body"
            color="muted"
            className={HOME_SECTION_DESCRIPTION}
          >
            {t("buildDescription")}
          </MotionTypography>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {(["building", "creating", "exploring"] as const).map((key, index) => (
              <MotionChip
                {...activityReveal(reduced, 0.09 + index * 0.035, 6)}
                key={key}
                size="sm"
                variant="soft"
              >
                {t(`buildChips.${key}`)}
              </MotionChip>
            ))}
          </div>
        </header>

        <ActivityReducedMotion.Provider value={reduced}>
          <div className="relative w-full max-w-3xl min-w-0">
            {isNear ? <ActivityFeed /> : <ActivitySpace />}
          </div>
        </ActivityReducedMotion.Provider>
      </section>
    </Section>
  );
}

// Match the loading layout until the section is near the viewport or the request is slow.
function ActivitySpace() {
  return <div aria-hidden="true" className="h-[580px]" />;
}

function ActivityLoading() {
  const t = useTranslations("Home.lately");
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">{t("loadingGithub")}</span>
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

// This component mounts only after the viewport observer fires, so storage is never read during SSR.
function ActivityFeed() {
  const t = useTranslations("Home.lately");
  const [snapshot] = useState(readActivitySnapshot);
  const { data, isLoading, fulfilledTimeStamp } = useGetGitHubActivityQuery(undefined, {
    pollingInterval: activityRefreshInterval,
    skipPollingIfUnfocused: true,
  });
  useEffect(() => {
    if (data && fulfilledTimeStamp) saveActivitySnapshot(data, fulfilledTimeStamp);
  }, [data, fulfilledTimeStamp]);

  const activity = data?.available ? data : snapshot;
  const loading = !activity && isLoading;
  const [slow, setSlow] = useState(false);
  useTimeout(() => setSlow(true), 350, { autoInvoke: loading });
  return (
    <ActivitySwap
      state={loading ? "loading" : activity?.available ? "ready" : "error"}
      loading={loading}
    >
      {loading ? (
        slow ? (
          <ActivityLoading />
        ) : (
          <ActivitySpace />
        )
      ) : activity?.available ? (
        <GitHubActivity activity={activity} />
      ) : (
        <Card role="status" variant="secondary">
          <Card.Header>
            <Card.Title>{t("githubUnavailable")}</Card.Title>
            <Card.Description>{t("githubUnavailableHint")}</Card.Description>
          </Card.Header>
        </Card>
      )}
    </ActivitySwap>
  );
}

function GitHubActivity({ activity }: { activity: GitHubActivityResponse }) {
  const [{ selected, direction }, setSelection] = useState<{
    selected: string | null;
    direction: number;
  }>({ selected: null, direction: 0 });
  const months = Array.from(new Set(activity.contributionDays.map((day) => day.date.slice(0, 7))));
  const month = selected && months.includes(selected) ? selected : activity.month;
  function selectMonth(value: string) {
    if (value === month) return;
    setSelection({
      selected: value === activity.month ? null : value,
      direction: value < month ? -1 : 1,
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {activity.contributionDays.length > 0 && (
        <ContributionCalendar
          contributionDays={activity.contributionDays}
          month={month}
          onMonthChange={selectMonth}
        />
      )}
      <MonthlyActivity
        current={activity}
        direction={direction}
        month={month}
        months={months}
        onMonthChange={selectMonth}
      />
    </div>
  );
}
