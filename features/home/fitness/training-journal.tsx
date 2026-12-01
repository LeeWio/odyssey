"use client";

import { parseDate, type CalendarDate } from "@internationalized/date";
import { useMounted } from "@mantine/hooks";
import { Button, Chip, Modal, Skeleton, Table, Typography, toast } from "@heroui/react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { selectIsAdmin } from "@/lib/features/auth/auth-slice";
import { useAppSelector } from "@/lib/hooks";
import { Section } from "@/components/layout/section";
import { HOME_SECTION_CONTENT, HOME_SECTION_DESCRIPTION, HOME_SECTION_TITLE } from "../layout";
import { TrainingTrends } from "./training-trends";
import { BodyOverview } from "./body-overview";
import { JournalDialog, MeasurementForm } from "./journal-dialog";
import { WeeklyTraining, workoutStateColors } from "./weekly-training";
import {
  groupWorkoutWeeks,
  readLegacyImport,
  useAddFitnessMeasurementMutation,
  useCheckInFitnessWorkoutMutation,
  useGetAdminFitnessJournalQuery,
  useGetPublicFitnessJournalQuery,
  useImportFitnessJournalMutation,
  useSaveFitnessWorkoutMutation,
} from "./journal-api";
import { currentWeek, getProgress, localDate, weekdays, type BodyMetric } from "./journal-data";

type Dialog = "trainingHistory" | "record" | "import";

export function TrainingJournal() {
  const t = useTranslations("Home.fitness");
  const mounted = useMounted();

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
      {mounted ? <JournalContent /> : <Skeleton className={`${HOME_SECTION_CONTENT} h-96`} />}
    </Section>
  );
}

function JournalContent() {
  const t = useTranslations("Home.fitness");
  const format = useFormatter();
  const date = parseDate(localDate());
  const weekStart = currentWeek(date);
  const [selectedWeek, setSelectedWeek] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>();
  const [metric, setMetric] = useState<BodyMetric>("weight");
  const canEdit = useAppSelector(selectIsAdmin);
  const publicQuery = useGetPublicFitnessJournalQuery(undefined, { skip: canEdit });
  const adminQuery = useGetAdminFitnessJournalQuery(undefined, { skip: !canEdit });
  const query = canEdit ? adminQuery : publicQuery;
  const [addMeasurement, measurementMutation] = useAddFitnessMeasurementMutation();
  const [saveWorkout, workoutMutation] = useSaveFitnessWorkoutMutation();
  const [checkInWorkout, checkInMutation] = useCheckInFitnessWorkoutMutation();
  const [importJournal, importMutation] = useImportFitnessJournalMutation();
  const [imported, setImported] = useState(false);

  if (query.isLoading || query.isUninitialized) {
    return <Skeleton className={`${HOME_SECTION_CONTENT} h-96`} />;
  }
  if (!query.data) {
    return (
      <div className={`${HOME_SECTION_CONTENT} flex flex-wrap items-center gap-3`} role="alert">
        <Typography color="muted">{t("loadError")}</Typography>
        <Button size="sm" variant="secondary" onPress={() => void query.refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  const weekKey = selectedWeek ?? weekStart.toString();
  const week = parseDate(weekKey);
  const isCurrentWeek = week.compare(weekStart) === 0;
  const serverWorkouts = query.data.workouts;
  const weeks = groupWorkoutWeeks(serverWorkouts);
  const workouts = weeks.get(weekKey) ?? weekdays.map(() => null);
  const currentWorkouts = weeks.get(weekStart.toString());
  const todayIndex = weekdays.findIndex(
    (_, index) => weekStart.add({ days: index }).compare(date) === 0
  );
  const todayState =
    todayIndex < 0 ? "rest" : (currentWorkouts?.[todayIndex]?.state ?? "unscheduled");
  const measurements = query.data.measurements;
  const history = Array.from(weeks.entries()).sort(([a], [b]) => b.localeCompare(a));
  const legacy = canEdit && !imported ? readLegacyImport(date.toString()) : null;
  const pendingImport = legacy && {
    measurements: legacy.measurements.filter(
      ({ date }) => !measurements.some((record) => record.date === date)
    ),
    workouts: legacy.workouts.filter(
      ({ date }) => !serverWorkouts.some((record) => record.date === date)
    ),
  };
  const hasPendingImport =
    pendingImport && (pendingImport.measurements.length > 0 || pendingImport.workouts.length > 0);

  function weekLabel(start: CalendarDate) {
    return format.dateTimeRange(start.toDate("UTC"), start.add({ days: 4 }).toDate("UTC"), {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }

  function close() {
    setDialog(undefined);
  }

  return (
    <div className={HOME_SECTION_CONTENT}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Typography type="body-sm" color="muted">
          {t("weekly.todayStatus")}
        </Typography>
        <Chip size="sm" color={workoutStateColors[todayState]}>
          {t(`weekly.states.${todayState}`)}
        </Chip>
        {hasPendingImport && (
          <Button size="sm" variant="secondary" onPress={() => setDialog("import")}>
            {t("importLocal")}
          </Button>
        )}
      </div>
      <BodyOverview
        today={date}
        measurements={measurements}
        selectedMetric={metric}
        onMetricChange={setMetric}
      />
      <div className="flex flex-col gap-4">
        <TrainingTrends
          today={date}
          measurements={measurements}
          metric={metric}
          onRecord={canEdit ? () => setDialog("record") : undefined}
        />
        <WeeklyTraining
          key={weekKey}
          today={date}
          week={week}
          label={weekLabel(week)}
          workouts={workouts}
          isCurrentWeek={isCurrentWeek}
          onCurrentWeek={() => setSelectedWeek(undefined)}
          onHistory={() => setDialog("trainingHistory")}
          canEdit={canEdit}
          isSaving={workoutMutation.isLoading || checkInMutation.isLoading || query.isFetching}
          onCheckIn={async (index) => {
            try {
              await checkInWorkout(week.add({ days: index }).toString()).unwrap();
            } catch {
              toast.danger(t("saveError"));
            }
          }}
          onSave={async (index, workout) => {
            try {
              await saveWorkout({
                ...workout,
                exercises: workout.exercises ?? [],
                date: week.add({ days: index }).toString(),
              }).unwrap();
              return true;
            } catch {
              toast.danger(t("saveError"));
              return false;
            }
          }}
        />
      </div>

      {canEdit && dialog === "import" && pendingImport && (
        <JournalDialog title={t("importLocal")} onClose={close}>
          <Modal.Body>
            <Typography>{t("importDescription")}</Typography>
          </Modal.Body>
          <Modal.Footer>
            <Button size="sm" variant="ghost" onPress={close}>
              {t("cancel")}
            </Button>
            <Button
              size="sm"
              isPending={importMutation.isLoading}
              onPress={async () => {
                try {
                  await importJournal(pendingImport).unwrap();
                  setImported(true);
                  close();
                } catch {
                  toast.danger(t("saveError"));
                }
              }}
            >
              {t("importConfirm")}
            </Button>
          </Modal.Footer>
        </JournalDialog>
      )}
      {canEdit && dialog === "record" && (
        <JournalDialog title={t("record")} onClose={close}>
          <MeasurementForm
            today={date}
            occupiedDates={new Set(measurements.map((entry) => entry.date))}
            onClose={close}
            isSaving={measurementMutation.isLoading}
            onSave={async (entry) => {
              try {
                await addMeasurement(entry).unwrap();
                close();
              } catch (error) {
                const conflict =
                  typeof error === "object" &&
                  error !== null &&
                  "status" in error &&
                  error.status === 409;
                toast.danger(t(conflict ? "duplicateDate" : "saveError"));
              }
            }}
          />
        </JournalDialog>
      )}
      {dialog === "trainingHistory" && (
        <JournalDialog title={t("trainingHistory")} onClose={close}>
          <Modal.Body>
            {history.length ? (
              <Table>
                <Table.ScrollContainer>
                  <Table.Content aria-label={t("trainingHistory")}>
                    <Table.Header>
                      <Table.Column isRowHeader>{t("week")}</Table.Column>
                      <Table.Column>{t("trainingProgress")}</Table.Column>
                      <Table.Column>{t("actions")}</Table.Column>
                    </Table.Header>
                    <Table.Body>
                      {history.map(([key, entries]) => (
                        <Table.Row key={key}>
                          <Table.Cell>{weekLabel(parseDate(key))}</Table.Cell>
                          <Table.Cell>{t("progress", getProgress(entries))}</Table.Cell>
                          <Table.Cell>
                            <Button
                              size="sm"
                              variant="ghost"
                              onPress={() => {
                                setSelectedWeek(key);
                                close();
                              }}
                            >
                              {t("view")}
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            ) : (
              <Typography color="muted">{t("emptyHistory")}</Typography>
            )}
          </Modal.Body>
        </JournalDialog>
      )}
    </div>
  );
}
