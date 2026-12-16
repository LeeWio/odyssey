"use client";

import circlePlusIcon from "@iconify-icons/gravity-ui/circle-plus";
import codeCommitsIcon from "@iconify-icons/gravity-ui/code-commits";
import codePullRequestIcon from "@iconify-icons/gravity-ui/code-pull-request";
import codePullRequestCheckIcon from "@iconify-icons/gravity-ui/code-pull-request-check";
import eyeIcon from "@iconify-icons/gravity-ui/eye";
import { Icon } from "@iconify/react";

import { Card, Chip, Link } from "@heroui/react";
import { motion } from "motion/react";
import { useContext } from "react";
import { activityReveal, ActivityReducedMotion } from "./contributions/activity-motion";
import { Timeline } from "@heroui-pro/react/timeline";
import { useLocale, useTranslations } from "next-intl";

import type { GitHubActivityResponse, GitHubRepositoryActivity } from "@/lib/features/github";

// HeroUI needs direct Timeline.Item children to place the rail and its last connector.
const MotionContent = motion.create(Timeline.Content);

const formatDate = (value: string | null, locale: string) =>
  value
    ? new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))
    : undefined;

const mapRepositories = (
  repositories: GitHubRepositoryActivity[],
  label: (count: number) => string
) =>
  repositories.map((repository) => ({
    commits: label(repository.count),
    href: repository.url,
    name: repository.nameWithOwner,
  }));

export function RepositoryActivity({ activity }: { activity: GitHubActivityResponse }) {
  const reduced = useContext(ActivityReducedMotion);
  const locale = useLocale();
  const t = useTranslations("Home.lately");
  const repositoryActivity = [
    {
      actor: activity.actor,
      icon: codeCommitsIcon,
      repositories: mapRepositories(activity.commitRepositories, (count) =>
        t("activityCommitCount", { count })
      ),
      status: "success" as const,
      title: t("activityCommittedAcross", { count: activity.commitRepositories.length }),
    },
    ...(activity.latestMergedPullRequest
      ? [
          {
            actor: activity.actor,
            date: formatDate(activity.latestMergedPullRequest.mergedAt, locale),
            icon: codePullRequestIcon,
            pullRequest: {
              additions: activity.latestMergedPullRequest.additions,
              comments: t("activityCommentCount", {
                count: activity.latestMergedPullRequest.commentCount,
              }),
              deletions: activity.latestMergedPullRequest.deletions,
              description: activity.latestMergedPullRequest.description,
              title: activity.latestMergedPullRequest.title,
              href: activity.latestMergedPullRequest.url,
            },
            status: "current" as const,
            title: t("activityMergedPullRequest", {
              repository: activity.latestMergedPullRequest.repositoryNameWithOwner,
            }),
          },
        ]
      : []),
    {
      actor: activity.actor,
      icon: circlePlusIcon,
      issueSummary: {
        closed: activity.closedIssues,
        open: activity.openIssues,
        total: activity.totalIssues,
      },
      repositories: mapRepositories(activity.issueRepositories, (count) =>
        t("activityIssueCount", { count })
      ),
      status: "warning" as const,
      title: t("activityOpenedIssues", {
        count: activity.totalIssues,
        repositories: activity.issueRepositories.length,
      }),
    },
    {
      actor: activity.actor,
      date: formatDate(activity.latestReviewAt, locale),
      icon: eyeIcon,
      repositories: mapRepositories(activity.reviewRepositories, (count) =>
        t("activityReviewCount", { count })
      ),
      status: "default" as const,
      title: t("activityReviewedPullRequests", {
        count: activity.totalReviews,
        repositories: activity.reviewRepositories.length,
      }),
    },
  ] as const;

  return (
    <Timeline size="sm">
      {repositoryActivity.map((event, index) => {
        if ("repositories" in event && !event.repositories.length) return null;
        return (
          <Timeline.Item key={event.title} status={event.status}>
            <Timeline.Marker key="marker" aria-hidden="true">
              <Icon ssr icon={event.icon} />
            </Timeline.Marker>
            <MotionContent
              key="content"
              {...activityReveal(reduced, index * 0.045, 8)}
              className="gap-2.5"
            >
              <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <h3 className="text-foreground m-0 text-sm leading-5 font-medium">
                    {event.title}
                  </h3>
                  <p className="text-muted m-0 text-xs leading-5">{event.actor}</p>
                </div>
                {"date" in event && event.date ? (
                  <time className="text-muted shrink-0 text-xs leading-5">{event.date}</time>
                ) : null}
              </div>

              {"repositories" in event ? (
                <div className="grid gap-1">
                  {event.repositories.map((repository) => (
                    <div
                      key={repository.name}
                      className="grid min-w-0 grid-cols-1 gap-0.5 sm:grid-cols-[minmax(0,200px)_auto] sm:items-center sm:gap-3"
                    >
                      <Link className="truncate text-xs" href={repository.href}>
                        {repository.name}
                      </Link>
                      <span className="text-muted text-xs">{repository.commits}</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {"pullRequest" in event ? (
                <Card className="w-full min-w-0">
                  <Card.Header className="gap-2.5">
                    <Icon
                      ssr
                      icon={codePullRequestCheckIcon}
                      className="text-accent size-4 shrink-0"
                    />
                    <div className="min-w-0">
                      <Card.Title className="text-sm leading-5">
                        <Link href={event.pullRequest.href}>{event.pullRequest.title}</Link>
                      </Card.Title>
                      <Card.Description className="mt-1 text-xs leading-5">
                        {event.pullRequest.description}
                      </Card.Description>
                    </div>
                  </Card.Header>
                  <Card.Footer className="mt-3 flex flex-wrap items-center gap-2 p-0">
                    <Chip color="success" size="sm" variant="soft">
                      +{event.pullRequest.additions}
                    </Chip>
                    <Chip color="danger" size="sm" variant="soft">
                      -{event.pullRequest.deletions}
                    </Chip>
                    <div aria-hidden="true" className="flex items-center gap-0.5">
                      <span className="bg-success size-2" />
                      <span className="bg-success size-2" />
                      <span className="bg-success size-2" />
                      <span className="bg-danger size-2" />
                      <span className="bg-separator size-2" />
                    </div>
                    <span className="text-muted text-xs">- {event.pullRequest.comments}</span>
                  </Card.Footer>
                </Card>
              ) : null}

              {"issueSummary" in event ? (
                <div className="flex flex-wrap gap-2">
                  <Chip color="success" size="sm" variant="soft">
                    {t("activityIssueOpened", { count: event.issueSummary.total })}
                  </Chip>
                  <Chip color="accent" size="sm" variant="soft">
                    {t("activityIssueClosed", { count: event.issueSummary.closed })}
                  </Chip>
                  <Chip color="danger" size="sm" variant="soft">
                    {t("activityIssueOpen", { count: event.issueSummary.open })}
                  </Chip>
                </div>
              ) : null}
            </MotionContent>
          </Timeline.Item>
        );
      })}
    </Timeline>
  );
}
