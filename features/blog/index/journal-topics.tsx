"use client";

import { Link, Skeleton, Typography } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useId } from "react";

export type JournalTopic = {
  id: number;
  name: string;
  slug: string;
  count?: number;
};

// Rotate translucent leaves around an off-centre axis. Each topic keeps its own
// silhouette and ink across page loads, regardless of the order of the facets.
function TopicMark({ id }: { id: number }) {
  const gradient = useId();
  const hue = (id * 97.43 + 10) % 360;
  const petals = 5 + ((id * 7) % 12);
  const radius = (id * 13) % 18;
  const tilt = (id * 53) % 76;
  const width = 10 + ((id * 31) % 28);
  return (
    <svg
      aria-hidden="true"
      viewBox="-50 -50 100 100"
      className="size-14 shrink-0 motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover/topic:rotate-12 sm:size-16"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={`oklch(91% 0.1 ${hue + 55})`} />
          <stop offset=".45" stopColor={`oklch(71% 0.18 ${hue})`} />
          <stop offset="1" stopColor={`oklch(42% 0.19 ${hue - 38})`} stopOpacity=".45" />
        </linearGradient>
      </defs>
      {Array.from({ length: petals }, (_, i) => (
        <rect
          key={i}
          x={-width / 2}
          y="-44"
          width={width}
          height={34 + ((id * 7) % 19)}
          rx={radius}
          fill={`url(#${gradient})`}
          fillOpacity=".82"
          transform={`rotate(${(i * 360) / petals}) rotate(${tilt} 0 -23)`}
        />
      ))}
    </svg>
  );
}

export function JournalTopics({
  topics,
  isLoading,
}: {
  topics: JournalTopic[];
  isLoading: boolean;
}) {
  const t = useTranslations("Journal");
  if (!isLoading && !topics.length) return null;
  return (
    <section aria-labelledby="journal-topics-title" className="flex min-w-0 flex-col gap-5">
      <div className="flex items-baseline justify-between gap-4">
        <Typography id="journal-topics-title" type="h2" className="text-2xl sm:text-3xl">
          {t("topicDirectory")}
        </Typography>
        <Link href="/single/categories">
          {t("allCategories")}
          <Link.Icon />
        </Link>
      </div>
      <nav
        aria-labelledby="journal-topics-title"
        data-testid="journal-topics"
        className="grid min-w-0 gap-x-8 gap-y-3 sm:grid-cols-2 sm:gap-y-5 lg:grid-cols-3 lg:gap-x-12"
      >
        {isLoading && !topics.length
          ? Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16" aria-hidden="true" />
            ))
          : topics.map((topic) => (
              <Link
                key={topic.id}
                href={`/single/categories/${encodeURIComponent(topic.slug)}`}
                aria-label={t("browseCategory", { name: topic.name })}
                className="group/topic flex w-full min-w-0 items-center gap-4 py-1"
              >
                <TopicMark id={topic.id} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-foreground text-lg font-semibold tracking-tight wrap-anywhere xl:text-xl">
                    {topic.name}
                  </span>
                  {topic.count != null && (
                    <span className="text-foreground/80 text-sm tabular-nums">
                      {t("indexArticleCount", { count: topic.count })}
                    </span>
                  )}
                </span>
                <Link.Icon />
              </Link>
            ))}
      </nav>
    </section>
  );
}
