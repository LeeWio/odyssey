"use client";

import { MotionChip, MotionTypography } from "@/components/ui";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import {
  ActivityReducedMotion,
  ActivitySwap,
  activityReveal,
} from "./contributions/activity-motion";
import { Section } from "@/components/layout/section";
import { useAppStore } from "@/lib/hooks";
import {
  githubApi,
  useGetGitHubActivityQuery,
  type GitHubActivityResponse,
} from "@/lib/features/github";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { Card, Chip, Skeleton, Typography } from "@heroui/react";
import { useTimeout } from "@mantine/hooks";
import { useState, type ReactNode } from "react";
import ContributionCalendar from "./contributions/contribution-calendar";
import { useTranslations } from "next-intl";
import {
  HOME_SECTION_CONTENT,
  HOME_SECTION_DESCRIPTION,
  HOME_SECTION_HEADER_CENTERED,
  HOME_SECTION_TITLE,
} from "./layout";
import { MonthlyActivity } from "./monthly-activity";

export function LatelySection({ children }: { children: ReactNode }) {
  const t = useTranslations("Home.lately");
  const reduced = useReducedMotionPreference();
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
          <div className="relative w-full max-w-3xl min-w-0">{children}</div>
        </ActivityReducedMotion.Provider>
      </section>
    </Section>
  );
}

// Reserve room while the server streams the overview, without flashing a skeleton.
function ActivitySpace() {
  return <div aria-hidden="true" className="h-[580px]" />;
}

function ActivityLoading() {
  const t = useTranslations("Home.lately");
  const [slow, setSlow] = useState(false);
  useTimeout(() => setSlow(true), 350, { autoInvoke: true });
  if (!slow) return <ActivitySpace />;
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">{t("loadingGithub")}</span>
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

const activityRefreshInterval = 60 * 60 * 1000;

export function ActivityFeed({
  initialActivity,
}: {
  initialActivity: GitHubActivityResponse | null;
}) {
  const t = useTranslations("Home.lately");
  const store = useAppStore();
  // Write the fulfilled entry before the hook subscribes. upsertQueryData fulfills
  // asynchronously, so its pending action would replace the server HTML with a skeleton.
  if (initialActivity) {
    const cached = githubApi.endpoints.getGitHubActivity.select(undefined)(store.getState());
    const cachedAt = Date.parse(cached.data?.fetchedAt ?? "");
    const incomingAt = Date.parse(initialActivity.fetchedAt);
    if (!cached.data?.available || !(cachedAt >= incomingAt)) {
      store.dispatch(
        githubApi.util.upsertQueryEntries([
          { endpointName: "getGitHubActivity", arg: undefined, value: initialActivity },
        ])
      );
    }
  }

  const { data, isLoading, isUninitialized } = useGetGitHubActivityQuery(undefined, {
    refetchOnMountOrArgChange: activityRefreshInterval / 1000,
    pollingInterval: activityRefreshInterval,
    skipPollingIfUnfocused: true,
  });
  const activity = data?.available ? data : initialActivity;
  const loading = !activity && (isUninitialized || isLoading);
  return (
    <ActivitySwap
      state={loading ? "loading" : activity?.available ? "ready" : "error"}
      loading={loading}
    >
      {loading ? (
        <ActivityLoading />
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
