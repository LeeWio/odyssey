"use client";

import { Button, Card, Chip, Typography } from "@heroui/react";
import type { CalendarDate } from "@internationalized/date";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { WorkoutSheet } from "./journal-dialog";
import { getProgress, weekdays, type Workout } from "./journal-data";

export const workoutStateColors = {
  planned: "default",
  inProgress: "accent",
  complete: "success",
  skipped: "warning",
  rest: "default",
  unscheduled: "default",
} as const;

export function WeeklyTraining({
  today,
  week,
  label,
  workouts,
  isCurrentWeek,
  onCurrentWeek,
  onHistory,
  canEdit,
  isSaving,
  onSave,
  onCheckIn,
}: {
  today: CalendarDate;
  week: CalendarDate;
  label: string;
  workouts: (Workout | null)[];
  isCurrentWeek: boolean;
  onCurrentWeek: () => void;
  onHistory: () => void;
  canEdit: boolean;
  isSaving: boolean;
  onSave: (index: number, workout: Workout) => Promise<boolean>;
  onCheckIn: (index: number) => Promise<void>;
}) {
  const t = useTranslations("Home.fitness");
  const format = useFormatter();
  const [selected, setSelected] = useState<number>();
  const [isOpen, setOpen] = useState(false);
  const isClosing = selected !== undefined && !isOpen;
  const progress = getProgress(workouts);

  function shortDate(day: CalendarDate) {
    return format.dateTime(day.toDate("UTC"), { month: "short", day: "numeric", timeZone: "UTC" });
  }

  return (
    <Card>
      <Card.Header className="flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <Card.Title>{t(isCurrentWeek ? "weekTitle" : "archivedWeek")}</Card.Title>
          <Card.Description>{label}</Card.Description>
        </div>
        <Button size="sm" variant="ghost" onPress={isCurrentWeek ? onHistory : onCurrentWeek}>
          {t(isCurrentWeek ? "trainingHistory" : "currentWeek")}
        </Button>
      </Card.Header>
      <Card.Content className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t("weekly.planned"), value: format.number(progress.planned) },
            { label: t("weekly.completed"), value: format.number(progress.complete) },
            { label: t("weekly.rate"), value: format.number(progress.rate, { style: "percent" }) },
            {
              label: t("weekly.duration"),
              value: format.number(progress.duration, { style: "unit", unit: "minute" }),
            },
          ].map(({ label, value }) => (
            <div key={label}>
              <Typography type="body-sm" color="muted">
                {label}
              </Typography>
              <Typography type="body" weight="semibold" className="text-xl tabular-nums">
                {value}
              </Typography>
            </div>
          ))}
        </div>
        <ol
          className="grid grid-cols-2 gap-3 @min-[55rem]/home-section:grid-cols-5"
          aria-label={t("weekTitle")}
        >
          {workouts.map((workout, index) => {
            const day = week.add({ days: index });
            const isToday = day.compare(today) === 0;
            const dayName = t(`days.${weekdays[index]}`);
            const state = workout?.state ?? "unscheduled";
            const title = state === "rest" ? t("recovery") : workout?.title;
            const summary = (
              <>
                <span className={`text-xs ${isToday ? "text-accent" : "text-muted"}`}>
                  {isToday ? t("todayOn", { day: dayName }) : dayName} · {shortDate(day)}
                </span>
                {title && <span className="w-full leading-snug wrap-anywhere">{title}</span>}
                <Chip size="sm" color={workoutStateColors[state]}>
                  {t(`weekly.states.${state}`)}
                </Chip>
              </>
            );
            return (
              <li key={day.toString()} className="flex min-w-0 flex-col items-start gap-1">
                {canEdit || workout ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-auto min-h-26 w-full flex-col items-start justify-start gap-1 px-3 py-2.5 text-start whitespace-normal"
                    isDisabled={isClosing || (canEdit && isSaving)}
                    aria-haspopup="dialog"
                    aria-current={isToday ? "date" : undefined}
                    onPress={() => {
                      setSelected(index);
                      setOpen(true);
                    }}
                  >
                    {summary}
                  </Button>
                ) : (
                  <div
                    className="flex min-h-26 w-full flex-col items-start gap-1 px-3 py-2.5"
                    aria-current={isToday ? "date" : undefined}
                  >
                    {summary}
                  </div>
                )}
                {canEdit && workout && state !== "rest" && state !== "complete" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={isClosing || isSaving}
                    aria-label={t("weekly.completeDay", { day: dayName })}
                    onPress={() => void onCheckIn(index)}
                  >
                    {t("weekly.checkIn")}
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      </Card.Content>
      {selected !== undefined && (
        <WorkoutSheet
          day={t(`days.${weekdays[selected]}`)}
          date={shortDate(week.add({ days: selected }))}
          workout={
            workouts[selected] ?? {
              title: "",
              state: "planned",
              note: "",
              durationMinutes: null,
              exercises: [],
            }
          }
          canEdit={canEdit}
          isSaving={isSaving}
          isOpen={isOpen}
          onClose={() => setOpen(false)}
          onExit={() => setSelected(undefined)}
          onSave={async (draft) => {
            if (await onSave(selected, draft)) setOpen(false);
          }}
        />
      )}
    </Card>
  );
}
