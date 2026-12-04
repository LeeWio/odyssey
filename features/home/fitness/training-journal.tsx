"use client";

import { Skeleton, Typography } from "@heroui/react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { DeferredContent } from "@/components/layout/deferred-content";
import { Section } from "@/components/layout/section";
import { HOME_SECTION_CONTENT, HOME_SECTION_DESCRIPTION, HOME_SECTION_TITLE } from "../layout";

function JournalPlaceholder() {
  return <Skeleton className={`${HOME_SECTION_CONTENT} h-96`} />;
}

const JournalContent = dynamic(
  () => import("./journal-content").then((module) => module.JournalContent),
  {
    loading: JournalPlaceholder,
  }
);

export function TrainingJournal() {
  const t = useTranslations("Home.fitness");

  return (
    <Section id="training-journal" aria-labelledby="training-journal-title">
      <header>
        <Typography
          id="training-journal-title"
          type="h2"
          weight="bold"
          className={HOME_SECTION_TITLE}
        >
          {t("title")}
        </Typography>
        <Typography type="body" color="muted" className={HOME_SECTION_DESCRIPTION}>
          {t("description")}
        </Typography>
      </header>
      <DeferredContent fallback={<JournalPlaceholder />}>
        <JournalContent />
      </DeferredContent>
    </Section>
  );
}
