"use client";

import mapPinIcon from "@iconify-icons/gravity-ui/map-pin";
import { createPageReveal } from "@/lib/motion";

import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";

import { EmptyState } from "@heroui-pro/react/empty-state";
import { Timeline } from "@heroui-pro/react/timeline";
import { Button, Card, Chip, Skeleton, Surface, Tabs, Typography } from "@heroui/react";
import { Icon } from "@iconify/react";
import { motion } from "motion/react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

import { DeferredContent } from "@/components/layout/deferred-content";
import { PageFrame } from "@/components/layout/page-frame";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { FootprintsMapFrame } from "./footprints-map-frame";
import {
  getFootprintMetaLabel,
  getFootprintYears,
  getSortedFootprints,
  type Footprint,
} from "./footprints-data";

const FootprintsMap = dynamic(
  () => import("./footprints-map").then((module) => module.FootprintsMap),
  { ssr: false, loading: MapPlaceholder }
);

function MapPlaceholder() {
  return (
    <FootprintsMapFrame compact={false}>
      <Skeleton aria-hidden className="h-full w-full" />
    </FootprintsMapFrame>
  );
}

const ALL_YEARS = "all";

function getSelectedYear(value: string | null, years: number[]) {
  if (!value || value === ALL_YEARS) return ALL_YEARS;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && years.includes(parsed) ? value : ALL_YEARS;
}

function FootprintDetail({ footprint }: { footprint: Footprint | null }) {
  const t = useTranslations("Footprints");
  if (!footprint) {
    return (
      <EmptyState className="min-h-56" size="lg">
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <Icon icon={mapPinIcon} aria-hidden="true" />
          </EmptyState.Media>
          <EmptyState.Title>{t("noPlaces")}</EmptyState.Title>
          <EmptyState.Description>{t("noPlacesHint")}</EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Card aria-label={t("selectedMemory")} className="overflow-hidden" variant="secondary">
      {footprint.image ? (
        <Card.Content>
          <div className="relative aspect-[16/9] w-full">
            <Image
              fill
              alt={t("memoryAlt", { place: footprint.place })}
              className="object-cover"
              sizes="(min-width: 1024px) 24rem, 100vw"
              src={footprint.image}
            />
          </div>
        </Card.Content>
      ) : null}
      <Card.Header>
        <Chip size="sm" variant="soft">
          {getFootprintMetaLabel(footprint)}
        </Chip>
        <Card.Title className="text-2xl tracking-[-0.03em] text-balance">
          {footprint.title}
        </Card.Title>
        <Typography color="muted" type="body-sm">
          {footprint.place}
        </Typography>
        <Card.Description className="leading-6">{footprint.memory}</Card.Description>
      </Card.Header>
      <Card.Footer className="flex flex-wrap gap-2">
        {footprint.tags.map((tag) => (
          <Chip key={tag} size="sm" variant="tertiary">
            {tag}
          </Chip>
        ))}
      </Card.Footer>
    </Card>
  );
}

export function FootprintsPage() {
  const t = useTranslations("Footprints");
  const shouldReduceMotion = useReducedMotionPreference();
  const { reveal } = createPageReveal(shouldReduceMotion);
  const { searchParams, updateQuery } = useQueryState();
  const years = getFootprintYears();
  const selectedYear = getSelectedYear(searchParams.get("year"), years);
  const requestedId = searchParams.get("place");

  const visibleFootprints = (() => {
    const sorted = getSortedFootprints();
    if (selectedYear === ALL_YEARS) return sorted;
    return sorted.filter((footprint) => footprint.year === Number(selectedYear));
  })();

  const activeId =
    requestedId && visibleFootprints.some((footprint) => footprint.id === requestedId)
      ? requestedId
      : (visibleFootprints[0]?.id ?? null);

  const selectedFootprint =
    visibleFootprints.find((footprint) => footprint.id === activeId) ?? null;

  const updateLocation = (changes: { place?: string; year?: string }) => {
    updateQuery({
      ...(changes.year === undefined
        ? {}
        : { year: changes.year === ALL_YEARS ? null : changes.year }),
      ...(changes.place === undefined ? {} : { place: changes.place }),
    });
  };

  const selectFootprint = (footprint: Footprint) => updateLocation({ place: footprint.id });

  return (
    <Surface variant="transparent" className="bg-background min-h-[100dvh] w-full">
      <PageFrame className="w-full">
        <header className="max-w-2xl">
          <motion.div {...reveal(0, 10)}>
            <Chip color="accent" size="sm" variant="soft">
              {t("eyebrow")}
            </Chip>
          </motion.div>
          <motion.div {...reveal(0.06)}>
            <Typography
              type="h1"
              weight="bold"
              className="mt-4 text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.92] tracking-[-0.045em] text-balance"
            >
              {t("title")}
            </Typography>
          </motion.div>
          <motion.div {...reveal(0.12, 14)}>
            <Typography color="muted" type="body" className="mt-5 max-w-xl leading-7">
              {t("description")}
            </Typography>
          </motion.div>
        </header>

        <div className="relative mt-8">
          <DeferredContent fallback={<MapPlaceholder />}>
            <FootprintsMap
              footprints={visibleFootprints}
              selectedId={activeId}
              onSelect={selectFootprint}
            />
          </DeferredContent>
          <div className="mt-4 lg:absolute lg:top-4 lg:right-4 lg:mt-0 lg:w-96">
            <FootprintDetail footprint={selectedFootprint} />
          </div>
        </div>

        <section aria-labelledby="footprints-timeline-title" className="mt-20">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Chip size="sm">{t("routeNotes")}</Chip>
              <Typography
                id="footprints-timeline-title"
                type="h2"
                weight="semibold"
                className="mt-3 text-3xl tracking-[-0.04em]"
              >
                {t("yearsInMotion")}
              </Typography>
            </div>
            <Typography color="muted" type="body-sm" className="tabular-nums">
              {t("placesInView", { count: visibleFootprints.length })}
            </Typography>
          </header>

          <Tabs
            className="mt-7 w-full"
            selectedKey={selectedYear}
            onSelectionChange={(key) => {
              updateLocation({ year: String(key), place: "" });
            }}
            variant="secondary"
          >
            <Tabs.ListContainer>
              <Tabs.List
                aria-label={t("filterYear")}
                className="justify-start gap-5 overflow-x-auto"
              >
                <Tabs.Tab id={ALL_YEARS}>
                  {t("allYears")}
                  <Tabs.Indicator />
                </Tabs.Tab>
                {years.map((year) => (
                  <Tabs.Tab key={year} id={String(year)}>
                    {year}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.ListContainer>
          </Tabs>

          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            {visibleFootprints.length === 0 ? (
              <EmptyState>
                <EmptyState.Header>
                  <EmptyState.Title>{t("noStops")}</EmptyState.Title>
                  <EmptyState.Description>{t("noStopsHint")}</EmptyState.Description>
                </EmptyState.Header>
              </EmptyState>
            ) : (
              <Timeline density="compact" size="sm">
                {visibleFootprints.map((footprint) => {
                  const isActive = footprint.id === activeId;

                  return (
                    <Timeline.Item key={footprint.id} status={isActive ? "current" : "default"}>
                      <Timeline.Marker>
                        <Icon icon={mapPinIcon} aria-hidden="true" />
                      </Timeline.Marker>
                      <Timeline.Content>
                        <Button
                          variant="ghost"
                          aria-pressed={isActive}
                          aria-label={t("readMemory", { place: footprint.place })}
                          className="h-auto w-full flex-col items-start gap-2 p-3 text-left whitespace-normal"
                          onPress={() => selectFootprint(footprint)}
                        >
                          <div className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1">
                            <Typography
                              color="muted"
                              type="body-xs"
                              className="font-mono tabular-nums"
                            >
                              {footprint.year}
                            </Typography>
                            <Typography color="muted" type="body-xs">
                              {footprint.place}
                            </Typography>
                          </div>
                          <Typography weight="semibold" className="text-left">
                            {footprint.title}
                          </Typography>
                          <Typography
                            color="muted"
                            type="body-sm"
                            className="line-clamp-2 text-left leading-6"
                          >
                            {footprint.memory}
                          </Typography>
                        </Button>
                      </Timeline.Content>
                    </Timeline.Item>
                  );
                })}
              </Timeline>
            )}
          </div>
        </section>
      </PageFrame>
    </Surface>
  );
}
