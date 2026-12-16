"use client";

import { motion } from "motion/react";
import { activityReveal, useActivityReducedMotion } from "./activity-motion";
import { Segment } from "@heroui-pro/react/segment";
import { Card, Tag, TagGroup, Typography } from "@heroui/react";
import buildingIcon from "@iconify-icons/lucide/building-2";
import flameIcon from "@iconify-icons/lucide/flame";
import gridIcon from "@iconify-icons/lucide/grid-2x2";
import starIcon from "@iconify-icons/lucide/star";
import trophyIcon from "@iconify-icons/lucide/trophy";
import { Icon } from "@iconify/react";
import { useFormatter, useTranslations } from "next-intl";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GitHubContributionDay } from "@/lib/features/github";
import { visibleDays, summarize } from "./calendar";
import { ContributionPlot } from "./contribution-plot";
import { calendarColors } from "./draw-calendar";

const MotionCard = motion.create(Card<"div">);
const levels = calendarColors().levels;
const stats = { current: flameIcon, longest: trophyIcon, busiest: starIcon };
type Stat = keyof typeof stats;

export default function ContributionCalendar({
  contributionDays,
  month,
  onMonthChange,
}: {
  month: string;
  onMonthChange: (month: string) => void;
  contributionDays: GitHubContributionDay[];
}) {
  const t = useTranslations("Home.lately.contributions");
  const reduced = useActivityReducedMotion();
  const format = useFormatter();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [skyline, setSkyline] = useState(false);
  const [pinned, setPinned] = useState<{ id: Stat; month: string } | null>(null);
  const [preview, setPreview] = useState<Stat | null>(null);
  const narrow = width < 580;
  const compact = width < 550;
  const days = useMemo(
    () => visibleDays(contributionDays, narrow, month),
    [contributionDays, narrow, month]
  );
  const historicalWindow =
    narrow && days.at(-1)?.date.toISOString().slice(0, 10) !== contributionDays.at(-1)?.date;
  const summary = useMemo(() => summarize(days), [days]);
  const highlight = preview ?? (pinned?.month === month ? pinned.id : null);
  const peak = days[summary.busiest.start];
  const date = format.dateTime(peak.date, { month: "short", day: "numeric", timeZone: "UTC" });

  useLayoutEffect(() => {
    const node = container.current!;
    setWidth(node.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <MotionCard
      {...activityReveal(reduced, 0.035, 12)}
      aria-labelledby="github-contributions-title"
      role="region"
    >
      <Card.Header>
        <div className="@container flex items-center justify-between gap-2">
          <div>
            <Card.Title id="github-contributions-title">{t("title")}</Card.Title>
            <Card.Description>
              {width === 0 ? (
                <>
                  <span className="@[580px]:hidden">{t("halfYear", { count: summary.total })}</span>
                  <span className="hidden @[580px]:inline">
                    {t("year", {
                      count: contributionDays.reduce((sum, day) => sum + day.count, 0),
                    })}
                  </span>
                </>
              ) : (
                t(historicalWindow ? "shown" : narrow ? "halfYear" : "year", {
                  count: summary.total,
                })
              )}
            </Card.Description>
          </div>
          <Segment
            aria-label={t("view")}
            size="sm"
            selectedKey={skyline ? "skyline" : "grid"}
            onSelectionChange={(key) => setSkyline(key === "skyline")}
          >
            <Segment.Item id="grid" aria-label="Grid">
              <Icon ssr icon={gridIcon} aria-hidden="true" />
              <span className="hidden @[550px]:inline">Grid</span>
            </Segment.Item>
            <Segment.Item id="skyline" aria-label="Skyline">
              <Icon ssr icon={buildingIcon} aria-hidden="true" />
              <span className="hidden @[550px]:inline">Skyline</span>
            </Segment.Item>
          </Segment>
        </div>
      </Card.Header>
      <Card.Content>
        <div ref={container} className="@container">
          {width === 0 ? (
            // Match the grid's 26 or 53 weeks until the canvas can measure its container.
            <div
              aria-hidden="true"
              className="h-[calc((100cqw-33px)*7/26+28px)] @[580px]:h-[calc((100cqw-38px)*7/53+28px)]"
            />
          ) : (
            <ContributionPlot
              key={`${days[0].date.getTime()}-${days.length}`}
              month={month}
              onMonthChange={(value) => {
                setPinned(null);
                onMonthChange(value);
              }}
              days={days}
              width={width}
              skyline={skyline}
              highlight={highlight && summary[highlight].length ? summary[highlight] : undefined}
            />
          )}
        </div>
      </Card.Content>
      <Card.Footer>
        <div
          className={
            width ? "flex w-full flex-wrap items-center justify-between gap-2" : "invisible flex"
          }
        >
          <TagGroup
            aria-label={t("highlights")}
            size="sm"
            selectionMode="single"
            selectedKeys={
              pinned?.month === month && summary[pinned.id].length
                ? new Set([pinned.id])
                : new Set()
            }
            disabledKeys={(Object.keys(stats) as Stat[]).filter((id) => !summary[id].length)}
            onSelectionChange={(keys) => {
              setPreview(null);
              const next = keys === "all" ? null : ([...keys][0] as Stat | undefined);
              setPinned(next ? { id: next, month } : null);
            }}
          >
            <TagGroup.List>
              {(Object.keys(stats) as Stat[]).map((id) => {
                const busiest = id === "busiest";
                const value = busiest ? peak.count : summary[id].length;
                const label = busiest
                  ? t("busiest", { count: value })
                  : t(historicalWindow && id === "current" ? "ending" : id, { days: value });
                const detail = busiest && value ? t("peakDate", { date, count: value }) : label;
                const shortLabel =
                  (width < 320 || historicalWindow) && !busiest
                    ? t("short.days", { value })
                    : t(`short.${id}`, { value });
                return (
                  <Tag
                    key={id}
                    id={id}
                    textValue={label}
                    onHoverStart={() => setPreview(id)}
                    onHoverEnd={() => setPreview(null)}
                    onFocusChange={(focused) => setPreview(focused ? id : null)}
                  >
                    <Icon
                      ssr
                      icon={stats[id]}
                      className={busiest ? "text-success" : "text-warning"}
                      aria-hidden="true"
                    />
                    {compact ? shortLabel : detail}
                  </Tag>
                );
              })}
            </TagGroup.List>
          </TagGroup>
          {width >= 700 && (
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <Typography type="body-xs" color="muted">
                {t("less")}
              </Typography>
              <svg width="71" height="11">
                {levels.map((color, i) => (
                  <rect key={color} x={i * 15} width="11" height="11" rx="2" fill={color} />
                ))}
              </svg>
              <Typography type="body-xs" color="muted">
                {t("more")}
              </Typography>
            </div>
          )}
        </div>
      </Card.Footer>
    </MotionCard>
  );
}
