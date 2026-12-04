"use client";

import { Button, Card, Typography } from "@heroui/react";
import { ChartTooltip, Segment } from "@heroui-pro/react";
import type { CalendarDate } from "@internationalized/date";
import { useMediaQuery } from "@mantine/hooks";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceDot, Tooltip, XAxis, YAxis } from "recharts";
import { metricUnits, type BodyMetric, type Measurement } from "./journal-data";
import { bodyMetricColors, getBodyTrend, trendRanges, type TrendRange } from "./measurement-trends";

const dayMs = 86_400_000;
const dateFormat = { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" } as const;
const numberFormat = { maximumFractionDigits: 2 } as const;

export function TrainingTrends({
  today,
  measurements,
  metric,
  onRecord,
}: {
  today: CalendarDate;
  measurements: Measurement[];
  metric: BodyMetric;
  onRecord?: () => void;
}) {
  const t = useTranslations("Home.fitness");
  const format = useFormatter();
  const tapOnly = useMediaQuery("(hover: none)");
  const [range, setRange] = useState<TrendRange>("90");
  const { latest, points } = getBodyTrend(measurements, metric, today, range);
  const instructionsId = useId();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [keyboardActive, setKeyboardActive] = useState(false);
  const index = Math.min(selectedIndex, points.length - 1);
  const selected = points[index];
  const unit = metricUnits[metric];
  const changeUnit = metric === "bodyFat" ? t("overview.percentagePoints") : unit;
  const reading = (value: number) =>
    `${format.number(value, numberFormat)}${unit === "%" ? "%" : ` ${unit}`}`;
  const changeLabel = (value: number) =>
    t("trend.change", {
      value: format.number(value, { ...numberFormat, signDisplay: "exceptZero" }),
      unit: changeUnit,
    });
  const color = bodyMetricColors[metric];
  const single = points.length === 1;
  const low = Math.min(...points.map(({ value }) => value));
  const high = Math.max(...points.map(({ value }) => value));
  const padding = Math.max((high - low) * 0.15, 0.15);
  const labels = new Map(points.map((point) => [point.time, point]));
  const crossesYears = points[0]?.date.slice(0, 4) !== points.at(-1)?.date.slice(0, 4);

  function pointTooltip(point: (typeof points)[number]) {
    return (
      <ChartTooltip indicator="line" className="max-w-48 sm:max-w-none">
        <ChartTooltip.Header>{format.dateTime(point.time, dateFormat)}</ChartTooltip.Header>
        <ChartTooltip.Item>
          <ChartTooltip.Indicator color={color} />
          <ChartTooltip.Label>{t(metric)}</ChartTooltip.Label>
          <ChartTooltip.Value>{reading(point.value)}</ChartTooltip.Value>
        </ChartTooltip.Item>
        {point.change !== null && (
          <ChartTooltip.Item>
            <ChartTooltip.Label className="whitespace-normal">
              {changeLabel(point.change)}
            </ChartTooltip.Label>
          </ChartTooltip.Item>
        )}
      </ChartTooltip>
    );
  }

  return (
    <Card id="fitness-trends" className="scroll-mt-24">
      <Card.Header className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <Card.Title>{t("trend.metricTitle", { metric: t(metric), unit })}</Card.Title>
          {latest && (
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Typography type="h4" weight="semibold" className="tabular-nums">
                {reading(latest.value)}
              </Typography>
              {latest.change !== null && (
                <Typography type="body-sm" color="muted">
                  {changeLabel(latest.change)}
                </Typography>
              )}
              <Typography type="body-sm" color="muted">
                {format.dateTime(latest.time, dateFormat)}
              </Typography>
            </div>
          )}
        </div>
        {onRecord && (
          <Button size="sm" onPress={onRecord}>
            {t("record")}
          </Button>
        )}
      </Card.Header>
      <Card.Content className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segment
            size="sm"
            aria-label={t("trend.range")}
            className="max-w-full overflow-x-auto"
            selectedKey={range}
            onSelectionChange={(key) => {
              const next = trendRanges.find((item) => item === key);
              if (next) setRange(next);
            }}
          >
            {trendRanges.map((item) => (
              <Segment.Item key={item} id={item} className="w-auto shrink-0 max-[390px]:px-[5px]">
                {t(`trend.ranges.${item}`)}
              </Segment.Item>
            ))}
          </Segment>
        </div>
        {!selected ? (
          <div className="grid min-h-80 place-items-center px-4 text-center">
            <Typography color="muted">
              {t(latest ? "trend.rangeEmpty" : onRecord ? "trend.emptyOwner" : "trend.empty")}
            </Typography>
          </div>
        ) : (
          <div className="relative min-w-0">
            <p id={instructionsId} className="sr-only">
              {t("trend.keyboardInstructions")}
            </p>
            <input
              type="range"
              min={0}
              max={points.length - 1}
              value={index}
              aria-label={t("trend.metricTitle", { metric: t(metric), unit })}
              aria-describedby={instructionsId}
              aria-valuetext={t("trend.readingAnnouncement", {
                date: format.dateTime(selected.time, dateFormat),
                value: reading(selected.value),
                hasChange: selected.change === null ? "no" : "yes",
                change: selected.change === null ? "" : changeLabel(selected.change),
              })}
              className="peer pointer-events-none absolute inset-0 m-0 size-full opacity-0"
              onFocus={() => setKeyboardActive(true)}
              onBlur={() => setKeyboardActive(false)}
              onChange={(event) => {
                setSelectedIndex(event.currentTarget.valueAsNumber);
                setKeyboardActive(true);
              }}
            />
            <div
              aria-hidden="true"
              className="line-chart peer-focus-visible:outline-focus relative touch-pan-y peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 [&_.recharts-line-dots_.recharts-line-dot:last-child]:[r:5]"
              onPointerMoveCapture={() => setKeyboardActive(false)}
              onPointerDownCapture={() => setKeyboardActive(false)}
            >
              <LineChart
                key={metric}
                responsive
                accessibilityLayer={false}
                data={points}
                style={{ width: "100%", height: 320 }}
                margin={{ top: 12, right: 18, bottom: 4, left: 4 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="time"
                  type="number"
                  domain={
                    single
                      ? [points[0].time - dayMs, points[0].time + dayMs]
                      : ["dataMin", "dataMax"]
                  }
                  ticks={points.map(({ time }) => time)}
                  minTickGap={24}
                  interval="preserveStartEnd"
                  tickFormatter={(value) =>
                    format.dateTime(value, {
                      ...(crossesYears ? { year: "2-digit" as const } : {}),
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })
                  }
                />
                <YAxis
                  domain={[
                    Math.max(0, low - padding),
                    unit === "%" ? Math.min(100, high + padding) : high + padding,
                  ]}
                  width={52}
                  tickFormatter={(value) => format.number(value, numberFormat)}
                />
                <Line
                  dataKey="value"
                  name={t(metric)}
                  type="monotone"
                  stroke={color}
                  strokeWidth={2}
                  dot={{ r: single ? 5 : 3, fill: color, strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive="auto"
                  animationDuration={240}
                  animationEasing="ease-out"
                />
                {keyboardActive && (
                  <ReferenceDot
                    x={selected.time}
                    y={selected.value}
                    r={6}
                    fill={color}
                    stroke="var(--color-background)"
                  />
                )}
                <Tooltip
                  active={keyboardActive ? false : undefined}
                  trigger={tapOnly ? "click" : "hover"}
                  isAnimationActive={false}
                  content={({ active, label }) => {
                    const point = labels.get(Number(label));
                    if (!active || !point) return null;
                    return pointTooltip(point);
                  }}
                />
              </LineChart>
              {keyboardActive && (
                <div
                  className={`pointer-events-none absolute top-3 ${index < (points.length - 1) / 2 ? "end-3" : "start-3"}`}
                >
                  {pointTooltip(selected)}
                </div>
              )}
            </div>
          </div>
        )}
      </Card.Content>
    </Card>
  );
}
