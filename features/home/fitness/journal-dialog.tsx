"use client";

import type { CalendarDate } from "@internationalized/date";
import {
  Button,
  Calendar,
  DateField,
  DatePicker,
  Disclosure,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  NumberField,
  Radio,
  RadioGroup,
  Sheet,
  TextArea,
  TextField,
  Typography,
} from "@heroui/react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import {
  bodyMetrics,
  type BodyMetric,
  workoutStates,
  type Exercise,
  type MeasurementInput,
  type Workout,
} from "./journal-data";

export function JournalDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-lg">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{title}</Modal.Heading>
            </Modal.Header>
            {children}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function FormActions({ onClose, isSaving }: { onClose: () => void; isSaving: boolean }) {
  const t = useTranslations("Home.fitness");
  return (
    <Modal.Footer className="px-0 pb-0">
      <Button variant="ghost" onPress={onClose}>
        {t("cancel")}
      </Button>
      <Button type="submit" isPending={isSaving}>
        {t("save")}
      </Button>
    </Modal.Footer>
  );
}

export function WorkoutSheet({
  day,
  date,
  workout,
  canEdit,
  isSaving,
  isOpen,
  onSave,
  onClose,
  onExit,
}: {
  day: string;
  date: string;
  workout: Workout;
  canEdit: boolean;
  isSaving: boolean;
  isOpen: boolean;
  onSave: (workout: Workout) => Promise<void>;
  onClose: () => void;
  onExit: () => void;
}) {
  const t = useTranslations("Home.fitness");
  const [draft, setDraft] = useState(workout);
  const [expanded, setExpanded] = useState(true);
  const [showExerciseErrors, setShowExerciseErrors] = useState(false);
  const change = (change: Partial<Workout>) => setDraft((current) => ({ ...current, ...change }));

  return (
    <Sheet
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => !open && onClose()}
      onAnimationEnd={(open) => !open && onExit()}
    >
      {/* Keep the swipe viewport anchored while the long homepage shifts underneath it. */}
      <Sheet.Backdrop
        isExiting
        className="[&_[data-sheet-scroll]]:fixed! [&_[data-sheet-scroll]]:top-0!"
      >
        <Sheet.Content className="w-full sm:max-w-lg">
          <Sheet.Dialog className="h-dvh">
            <Sheet.CloseTrigger />
            <Sheet.Header>
              <Sheet.Heading>{t("weekly.editDay", { day, date })}</Sheet.Heading>
            </Sheet.Header>
            {canEdit ? (
              <Sheet.Body>
                <Form
                  id="fitness-workout-form"
                  className="flex flex-col gap-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const { title, exercises, note, state } = draft;
                    if (state !== "rest" && exercises?.some(invalidExercise)) {
                      setShowExerciseErrors(true);
                      setExpanded(true);
                      return;
                    }
                    if (isSaving) return;
                    void onSave({
                      ...draft,
                      title: title.trim(),
                      durationMinutes: state === "rest" ? null : draft.durationMinutes,
                      note: note.trim(),
                      exercises:
                        state === "rest"
                          ? workout.exercises
                          : exercises?.map((exercise) => ({
                              ...exercise,
                              name: exercise.name.trim(),
                            })),
                    });
                  }}
                >
                  <TextField
                    isRequired={draft.state !== "rest"}
                    name="title"
                    value={draft.title}
                    onChange={(title) => change({ title })}
                    validate={(title) =>
                      draft.state !== "rest" && !title.trim() ? t("requiredWorkout") : null
                    }
                  >
                    <Label>{t("weekly.workout")}</Label>
                    <Input
                      variant="secondary"
                      maxLength={80}
                      placeholder={t("workoutPlaceholder")}
                    />
                    <FieldError />
                  </TextField>
                  <RadioGroup
                    name="status"
                    orientation="horizontal"
                    className="grid grid-cols-2 gap-x-4 gap-y-2 sm:flex sm:flex-wrap"
                    value={draft.state}
                    onChange={(key) => {
                      const state = workoutStates.find((item) => item === key);
                      if (state) change({ state });
                    }}
                  >
                    <Label className="col-span-full sm:w-full">{t("weekly.status")}</Label>
                    {workoutStates.map((state) => (
                      <Radio key={state} value={state}>
                        <Radio.Content>
                          <Radio.Control>
                            <Radio.Indicator />
                          </Radio.Control>
                          {t(`weekly.states.${state}`)}
                        </Radio.Content>
                      </Radio>
                    ))}
                  </RadioGroup>
                  <NumberField
                    className="min-w-0"
                    variant="secondary"
                    name="duration"
                    minValue={1}
                    maxValue={1440}
                    step={1}
                    formatOptions={{ maximumFractionDigits: 0 }}
                    isDisabled={draft.state === "rest"}
                    value={draft.durationMinutes ?? NaN}
                    onChange={(value) =>
                      change({ durationMinutes: Number.isFinite(value) ? value : null })
                    }
                  >
                    <Label>{t("weekly.durationField")}</Label>
                    <NumberField.Group>
                      <NumberField.Input />
                    </NumberField.Group>
                    <FieldError />
                  </NumberField>
                  {draft.state !== "rest" && (
                    <ExerciseFields
                      day={day}
                      exercises={draft.exercises ?? []}
                      isExpanded={expanded}
                      showErrors={showExerciseErrors}
                      onExpandedChange={setExpanded}
                      onChange={(exercises) => change({ exercises })}
                    />
                  )}
                  <TextField name="note" value={draft.note} onChange={(note) => change({ note })}>
                    <Label>{t("note")}</Label>
                    <TextArea variant="secondary" rows={2} maxLength={280} />
                  </TextField>
                </Form>
              </Sheet.Body>
            ) : (
              <Sheet.Body className="flex flex-col gap-4">
                <Typography weight="semibold">
                  {workout.state === "rest" ? t("recovery") : workout.title}
                </Typography>
                <Typography type="body-sm" color="muted">
                  {t(`weekly.states.${workout.state}`)}
                </Typography>
                {workout.durationMinutes !== null && (
                  <Typography type="body-sm">
                    {t("weekly.loggedMinutes", { minutes: workout.durationMinutes })}
                  </Typography>
                )}
                {workout.exercises?.length ? (
                  <ul className="flex flex-col gap-2" aria-label={t("exerciseDetails")}>
                    {workout.exercises.map((exercise) => (
                      <li key={exercise.id} className="flex flex-wrap justify-between gap-x-3">
                        <Typography type="body-sm">{exercise.name}</Typography>
                        <Typography type="body-sm" color="muted">
                          {t("exercisePrescription", { sets: exercise.sets, reps: exercise.reps })}
                        </Typography>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Sheet.Body>
            )}
            <Sheet.Footer>
              <Button size="sm" variant="ghost" onPress={onClose}>
                {t("cancel")}
              </Button>
              {canEdit && (
                <Button size="sm" type="submit" form="fitness-workout-form" isPending={isSaving}>
                  {t("save")}
                </Button>
              )}
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

function validCount(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

function invalidExercise(exercise: Exercise) {
  return !exercise.name.trim() || !validCount(exercise.sets) || !validCount(exercise.reps);
}

function ExerciseFields({
  day,
  exercises,
  isExpanded,
  showErrors,
  onExpandedChange,
  onChange,
}: {
  day: string;
  exercises: Exercise[];
  isExpanded: boolean;
  showErrors: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onChange: (exercises: Exercise[]) => void;
}) {
  const t = useTranslations("Home.fitness");
  const updateExercise = (id: string, change: Partial<Exercise>) =>
    onChange(
      exercises.map((exercise) => (exercise.id === id ? { ...exercise, ...change } : exercise))
    );

  return (
    <Disclosure isExpanded={isExpanded} onExpandedChange={onExpandedChange}>
      <Disclosure.Heading>
        <Button slot="trigger" size="sm" variant="ghost" aria-label={t("editExercisesOn", { day })}>
          {exercises.length
            ? t("exerciseCount", { count: exercises.length })
            : t("exerciseDetails")}
          <Disclosure.Indicator />
        </Button>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="flex flex-col gap-3 px-0 pt-2">
          {exercises.map((exercise) => (
            <div key={exercise.id} className="grid grid-cols-2 items-start gap-x-3 gap-y-2">
              <TextField
                className="col-span-2"
                validationBehavior="aria"
                isRequired
                isInvalid={showErrors && !exercise.name.trim()}
                value={exercise.name}
                onChange={(name) => updateExercise(exercise.id, { name })}
              >
                <Label>{t("exerciseName")}</Label>
                <Input variant="secondary" maxLength={80} />
                <FieldError>{t("requiredExerciseName")}</FieldError>
              </TextField>
              {(["sets", "reps"] as const).map((field) => (
                <NumberField
                  key={field}
                  className="min-w-0"
                  variant="secondary"
                  validationBehavior="aria"
                  isRequired
                  isInvalid={showErrors && !validCount(exercise[field])}
                  minValue={1}
                  formatOptions={{ maximumFractionDigits: 0 }}
                  value={exercise[field]}
                  onChange={(value) => updateExercise(exercise.id, { [field]: value })}
                >
                  <Label>{t(field)}</Label>
                  <NumberField.Group>
                    <NumberField.Input />
                  </NumberField.Group>
                  <FieldError>{t("requiredPositiveCount")}</FieldError>
                </NumberField>
              ))}
              <Button
                className="col-span-2 justify-self-end"
                size="sm"
                variant="danger-soft"
                aria-label={
                  exercise.name.trim()
                    ? t("removeExerciseNamed", { name: exercise.name.trim() })
                    : t("removeExercise")
                }
                onPress={() => onChange(exercises.filter(({ id }) => id !== exercise.id))}
              >
                {t("removeExercise")}
              </Button>
            </div>
          ))}
          <Button
            className="self-start"
            variant="secondary"
            size="sm"
            onPress={() =>
              onChange([
                ...exercises,
                {
                  id: crypto.randomUUID(),
                  name: "",
                  sets: 3,
                  reps: 10,
                },
              ])
            }
          >
            {t("addExercise")}
          </Button>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}

export function MeasurementForm({
  today,
  occupiedDates,
  isSaving,
  onSave,
  onClose,
}: {
  today: CalendarDate;
  occupiedDates: Set<string>;
  isSaving: boolean;
  onSave: (entry: MeasurementInput) => Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations("Home.fitness");
  const [date, setDate] = useState<CalendarDate | null>(today);
  const [values, setValues] = useState<Record<BodyMetric, number | null>>({
    weight: null,
    bodyFat: null,
    skeletalMuscle: null,
    waist: null,
  });
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const numberFormat = { maximumFractionDigits: 2 };

  return (
    <Modal.Body>
      <Form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isSaving || !date || date.compare(today) > 0) return;
          if (bodyMetrics.every((metric) => values[metric] === null)) {
            setError(t("requiredMetric"));
            return;
          }
          if (occupiedDates.has(date.toString())) {
            setError(t("duplicateDate"));
            return;
          }
          void onSave({
            date: date.toString(),
            ...values,
            note: note.trim(),
          });
        }}
      >
        <Typography type="body-sm" color="muted">
          {t("measurementVisibility")}
        </Typography>
        <DatePicker
          isRequired
          className="w-full"
          name="date"
          maxValue={today}
          value={date}
          onChange={setDate}
        >
          <Label>{t("date")}</Label>
          <DateField.Group fullWidth variant="secondary">
            <DateField.Input>
              {(segment) => <DateField.Segment segment={segment} />}
            </DateField.Input>
            <DateField.Suffix>
              <DatePicker.Trigger>
                <DatePicker.TriggerIndicator />
              </DatePicker.Trigger>
            </DateField.Suffix>
          </DateField.Group>
          <DatePicker.Popover>
            <Calendar aria-label={t("date")}>
              <Calendar.Header>
                <Calendar.NavButton slot="previous" />
                <Calendar.Heading />
                <Calendar.NavButton slot="next" />
              </Calendar.Header>
              <Calendar.Grid>
                <Calendar.GridHeader>
                  {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                </Calendar.GridHeader>
                <Calendar.GridBody>{(day) => <Calendar.Cell date={day} />}</Calendar.GridBody>
              </Calendar.Grid>
            </Calendar>
          </DatePicker.Popover>
          <FieldError />
        </DatePicker>
        <div className="grid w-full grid-cols-2 gap-4">
          {bodyMetrics.map((metric) => (
            <NumberField
              key={metric}
              className="min-w-0"
              variant="secondary"
              name={metric}
              value={values[metric] ?? NaN}
              onChange={(value) =>
                setValues((current) => ({
                  ...current,
                  [metric]: Number.isFinite(value) ? value : null,
                }))
              }
              minValue={0.01}
              maxValue={metric === "bodyFat" ? 100 : undefined}
              formatOptions={numberFormat}
            >
              <Label>{t(`${metric}Field`)}</Label>
              <NumberField.Group>
                <NumberField.Input />
              </NumberField.Group>
            </NumberField>
          ))}
        </div>
        <TextField className="w-full" name="note" value={note} onChange={setNote}>
          <Label>{t("note")}</Label>
          <TextArea variant="secondary" rows={2} maxLength={280} />
        </TextField>
        {error && (
          <Typography type="body-sm" role="alert" className="text-danger">
            {error}
          </Typography>
        )}
        <FormActions isSaving={isSaving} onClose={onClose} />
      </Form>
    </Modal.Body>
  );
}
