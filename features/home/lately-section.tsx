"use client";

import { useNearViewport } from "@/hooks/use-near-viewport";
import { Section } from "@/components/layout/section";
import { useGetGitHubActivityQuery } from "@/lib/features/github";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { Card, Chip, Skeleton, Typography } from "@heroui/react";
import { useTranslations } from "next-intl";
import {
  HOME_SECTION_CONTENT,
  HOME_SECTION_DESCRIPTION,
  HOME_SECTION_HEADER_CENTERED,
  HOME_SECTION_TITLE,
} from "./layout";
import { RepositoryActivity } from "./repository-activity";

export function LatelySection() {
  const t = useTranslations("Home.lately");
  const { ref, isNear } = useNearViewport<HTMLElement>();
  const { data: activity, isLoading } = useGetGitHubActivityQuery(undefined, {
    skip: !isNear,
    pollingInterval: 3600000,
    skipPollingIfUnfocused: true,
  });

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
        <Typography
          id="github-activity-title"
          type="h2"
          weight="bold"
          align="center"
          className={HOME_SECTION_TITLE}
        >
          {t("buildTitle")}
        </Typography>

        {!isNear || isLoading ? (
          <div role="status" className="grid w-full max-w-155 gap-3">
            <span className="sr-only">{t("loadingGithub")}</span>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : activity?.available ? (
          <RepositoryActivity activity={activity} />
        ) : (
          <Card role="status" className="w-full max-w-155" variant="secondary">
            <Card.Header>
              <Card.Title>{t("githubUnavailable")}</Card.Title>
              <Card.Description>{t("githubUnavailableHint")}</Card.Description>
            </Card.Header>
          </Card>
        )}
      </section>
    </Section>
  );
}
