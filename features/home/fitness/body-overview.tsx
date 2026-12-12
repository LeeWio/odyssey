"use client";

import {
  ArrowDown,
  ArrowUp,
  Droplet,
  Hand,
  RoundBrackets,
  WeightHanging,
} from "@/components/icons/gravity";
import { Button, Chip, Typography } from "@heroui/react";
import { KPI } from "@heroui-pro/react/kpi";
import type { CalendarDate } from "@internationalized/date";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { bodyMetrics, metricUnits, type BodyMetric, type Measurement } from "./journal-data";
import { bodyMetricColors, getBodyTrend } from "./measurement-trends";

const metricIcons = {
  weight: WeightHanging,
  bodyFat: Droplet,
  skeletalMuscle: Hand,
  waist: RoundBrackets,
};

export function BodyOverview({
  today,
  measurements,
  selectedMetric,
  onMetricChange,
}: {
  today: CalendarDate;
  measurements: Measurement[];
  selectedMetric: BodyMetric;
  onMetricChange: (metric: BodyMetric) => void;
}) {
  const t = useTranslations("Home.fitness");
  const locale = useLocale();
  const format = useFormatter();

  return (
    <div
      role="group"
      aria-label={t("overview.label")}
      className="mb-4 grid grid-cols-2 items-stretch gap-3 @min-[55rem]/home-section:grid-cols-4 @min-[55rem]/home-section:gap-4"
    >
      {bodyMetrics.map((metric) => {
        const { latest, points } = getBodyTrend(measurements, metric, today, "all");
        const Icon = metricIcons[metric];
        const selected = selectedMetric === metric;
        const unit = metricUnits[metric];
        const change = latest?.change ?? null;
        const changeUnit = metric === "bodyFat" ? t("overview.percentagePoints") : unit;
        const direction = change === null || change === 0 ? null : change < 0 ? "down" : "up";
        const chart = points.slice(-8);
        const floor = Math.min(...chart.map(({ value }) => value));

        return (
          <KPI
            key={metric}
            className={`relative motion-safe:transition-colors ${selected ? "bg-surface-secondary" : ""}`}
          >
            <Button
              variant="ghost"
              size="sm"
              className="absolute inset-0 z-10 h-full w-full rounded-[inherit] bg-transparent data-[hovered=true]:bg-transparent"
              aria-label={t(metric)}
              aria-pressed={selected}
              aria-controls="fitness-trends"
              onPress={() => onMetricChange(metric)}
            />
            <KPI.Header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-2 @min-[72rem]/home-section:grid-cols-[auto_minmax(0,1fr)_auto]">
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <KPI.Title className={selected ? "text-accent" : "text-foreground"}>
                <span className="block leading-tight">{t(metric)}</span>
                {locale === "zh" && (
                  <span className="text-muted mt-0.5 block text-xs leading-tight">
                    {t(`overview.english.${metric}`)}
                  </span>
                )}
              </KPI.Title>
              {change !== null && (
                <div className="col-span-full justify-self-start @min-[72rem]/home-section:col-span-1">
                  <Chip
                    aria-label={
                      direction
                        ? t(`overview.${direction}`, {
                            amount: format.number(Math.abs(change), { maximumFractionDigits: 2 }),
                            unit: changeUnit,
                          })
                        : t("overview.noChange")
                    }
                  >
                    {direction === "down" && <ArrowDown aria-hidden="true" className="size-3" />}
                    {direction === "up" && <ArrowUp aria-hidden="true" className="size-3" />}
                    {format.number(Math.abs(change), { maximumFractionDigits: 2 })}{" "}
                    {metric === "bodyFat" ? t("overview.pp") : unit}
                  </Chip>
                </div>
              )}
            </KPI.Header>
            <KPI.Content className="mt-4">
              {latest ? (
                <>
                  <KPI.Value
                    className="flex items-baseline gap-1.5 text-[clamp(1.375rem,7.5vw,1.875rem)] leading-none font-bold whitespace-nowrap tabular-nums min-[375px]:text-4xl @min-[55rem]/home-section:text-5xl"
                    locale={locale}
                    minimumFractionDigits={1}
                    maximumFractionDigits={2}
                    value={latest.value}
                  >
                    {(formatted) => (
                      <>
                        {formatted}
                        <span className="text-muted shrink-0 text-sm font-medium sm:text-base">
                          {unit}
                        </span>
                      </>
                    )}
                  </KPI.Value>
                  <Typography type="body-sm" color="muted" className="mt-1 tabular-nums">
                    {format.dateTime(latest.time, { dateStyle: "medium", timeZone: "UTC" })}
                  </Typography>
                </>
              ) : (
                <>
                  <Typography type="h4" weight="bold" aria-hidden="true">
                    —
                  </Typography>
                  <Typography type="body-sm" color="muted">
                    {t("overview.empty")}
                  </Typography>
                </>
              )}
            </KPI.Content>
            {chart.length > 1 && (
              <div className="mt-auto pt-2" aria-hidden="true">
                <KPI.Chart
                  className="[--kpi-chart-fade:0%]"
                  color={bodyMetricColors[metric]}
                  data={chart.map(({ value }) => ({ value: value - floor }))}
                  height={74}
                  strokeWidth={2}
                  areaProps={{ isAnimationActive: "auto" }}
                />
              </div>
            )}
          </KPI>
        );
      })}
    </div>
  );
}
