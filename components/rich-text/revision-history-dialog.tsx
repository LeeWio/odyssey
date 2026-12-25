"use client";

import clockArrowRotateLeftIcon from "@iconify-icons/gravity-ui/clock-arrow-rotate-left";
import {
  Alert,
  AlertDialog,
  Button,
  Label,
  ListBox,
  Modal,
  Select,
  Spinner,
  toast,
} from "@heroui/react";
import { RichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { Icon } from "@iconify/react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import { createReaderExtensionKit } from "./extensions/reader-kit";
import { EDITOR_PROSE_CLASS_NAME } from "./prose";
import {
  useGetPostRevisionsQuery,
  useRevertPostRevisionMutation,
  type PostRevision,
} from "@/lib/features/post";
import { getApiErrorMessage } from "@/lib/api/errors";
import { useCompareRevisionsQuery } from "@/lib/features/openapi/openapi-api";
import type { OpenApiComponents } from "@/lib/features/openapi/openapi.generated";
import { normalizeRichTextDocument, parseJSONContent } from "./utils/document-normalizer";
import { compareBlocks, createTextDiff, extractDocumentText } from "./utils/text-diff";

interface RevisionHistoryDialogProps {
  postId: number;
  isDisabled?: boolean;
  onRestored?: () => Promise<void> | void;
}

function formatRevisionDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const comparisonFields = ["title", "summary", "content"] as const;

function formatBodySource(value: string) {
  // Tiptap documents are stored as JSON. Line breaks make the source readable
  // without interpreting any saved markup or mounting an editor.
  try {
    const parsed = JSON.parse(value);
    if (parsed?.type === "doc") return JSON.stringify(parsed, null, 2);
  } catch {
    // Markdown and HTML are already source text.
  }
  return value;
}

function RevisionContentPreview({ value }: { value: string }) {
  const t = useTranslations("EditorDraft.revisions");
  const document = useMemo(() => {
    const parsed = parseJSONContent(value);
    return parsed ? normalizeRichTextDocument(parsed) : null;
  }, [value]);
  const extensions = useMemo(() => createReaderExtensionKit(), []);

  if (!document) {
    return (
      <pre className="text-foreground max-h-80 overflow-y-auto font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap">
        {formatBodySource(value)}
      </pre>
    );
  }

  return (
    <RichTextEditor
      aria-label={t("preview")}
      className="min-w-0"
      defaultValue={document}
      extensions={extensions}
      isReadOnly
      editorOptions={{
        editorProps: {
          attributes: { class: EDITOR_PROSE_CLASS_NAME },
        },
      }}
    >
      <RichTextEditor.Shell>
        <RichTextEditor.Content className="max-h-80" />
      </RichTextEditor.Shell>
    </RichTextEditor>
  );
}

function revisionText(value: string, field: (typeof comparisonFields)[number]) {
  if (field !== "content") return value;
  const document = parseJSONContent(value);
  return document ? extractDocumentText(document) : formatBodySource(value);
}

export function RevisionBlockChanges({
  original,
  revised,
}: {
  original: unknown;
  revised: unknown;
}) {
  const t = useTranslations("EditorDraft.revisions");
  const changes = useMemo(() => {
    const a = parseJSONContent(original),
      b = parseJSONContent(revised);
    return a && b ? compareBlocks(a, b) : [];
  }, [original, revised]);
  if (!changes.length) return null;
  return (
    <ul className="grid max-h-40 gap-1 overflow-y-auto text-sm wrap-anywhere">
      {changes.map(({ kind, label, from, to }) => (
        <li key={kind + to}>
          <span className="text-muted">
            {kind === "moved" ? t("moved", { from, to }) : t("formatted", { n: to })}
          </span>{" "}
          · {label}
        </li>
      ))}
    </ul>
  );
}

export function RevisionInlineDiff({ original, revised }: { original: string; revised: string }) {
  const parts = useMemo(() => createTextDiff(original, revised), [original, revised]);

  return (
    <p className="text-foreground text-sm leading-6 wrap-anywhere whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (part.kind === "insert") {
          return (
            <ins
              className="bg-success-soft text-success-foreground rounded-sm px-0.5 no-underline"
              key={`${part.kind}-${index}`}
            >
              {part.text}
            </ins>
          );
        }
        if (part.kind === "delete") {
          return (
            <del
              className="bg-danger-soft text-danger-foreground rounded-sm px-0.5"
              key={`${part.kind}-${index}`}
            >
              {part.text}
            </del>
          );
        }
        return <span key={`${part.kind}-${index}`}>{part.text}</span>;
      })}
    </p>
  );
}

export function RevisionComparison({
  diff,
  baseVersion,
  targetVersion,
}: {
  diff: OpenApiComponents["schemas"]["PostDiffResponse"];
  baseVersion: number;
  targetVersion: number;
}) {
  const t = useTranslations("EditorDraft.revisions");
  const changedFields = comparisonFields
    .filter((key) => diff[key]?.changed)
    .map((key) => ({ key, label: t(key) }));

  if (changedFields.length === 0) {
    return <p className="text-muted text-sm">{t("match")}</p>;
  }

  return (
    <div className="grid min-w-0 gap-4">
      <section
        aria-label={t("changes")}
        className="border-separator bg-surface-secondary/50 grid min-w-0 gap-3 rounded-xl border p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-foreground text-sm font-semibold">{t("changes")}</h3>
          <p className="text-muted text-xs">
            <span className="text-danger-foreground">{t("removed")}</span> ·{" "}
            <span className="text-success-foreground">{t("added")}</span>
          </p>
        </div>
        {changedFields.map(({ key, label }) => {
          const original = revisionText(diff[key]?.original ?? "", key);
          const revised = revisionText(diff[key]?.revised ?? "", key);
          return (
            <div key={key} className="grid gap-1">
              <h4 className="text-muted text-xs font-medium">{label}</h4>
              {key === "content" && (
                <RevisionBlockChanges
                  original={diff.content?.original}
                  revised={diff.content?.revised}
                />
              )}
              <RevisionInlineDiff original={original} revised={revised} />
            </div>
          );
        })}
      </section>
      {changedFields.map(({ key, label }) => {
        const field = diff[key];
        const versions = [
          { title: t("from", { n: baseVersion }), value: field?.original ?? "" },
          { title: t("to", { n: targetVersion }), value: field?.revised ?? "" },
        ];

        return (
          <section key={key} aria-label={label} className="grid min-w-0 gap-2">
            <h3 className="text-foreground text-sm font-semibold">{label}</h3>
            <div className="grid min-w-0 gap-2 md:grid-cols-2">
              {versions.map(({ title, value }) => (
                <div key={title} className="border-separator min-w-0 rounded-xl border p-3">
                  <h4 className="text-muted mb-2 text-xs font-medium">{title}</h4>
                  {value ? (
                    key === "content" ? (
                      <RevisionContentPreview value={value} />
                    ) : (
                      <pre className="text-foreground font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap">
                        {value}
                      </pre>
                    )
                  ) : (
                    <p className="text-muted text-xs">{t("empty")}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function RevisionHistoryDialog({
  postId,
  isDisabled = false,
  onRestored,
}: RevisionHistoryDialogProps) {
  const t = useTranslations("EditorDraft.revisions");
  const comparisonId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreConflict, setRestoreConflict] = useState(false);
  const [restoreRequest, setRestoreRequest] = useState<{
    revision: PostRevision;
    expectedRevision: number;
  } | null>(null);
  const {
    currentData: revisions = [],
    isFetching,
    isError,
    refetch,
  } = useGetPostRevisionsQuery(postId, {
    skip: !isOpen,
    refetchOnMountOrArgChange: true,
  });
  const [revertPostRevision, { isLoading: isReverting }] = useRevertPostRevisionMutation();

  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(null);
  const [baselineId, setBaselineId] = useState<number | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const activeRevision =
    revisions.find((revision) => revision.id === selectedRevisionId) ?? revisions[0];
  const baselineOptions = revisions.filter((revision) => revision.id !== activeRevision?.id);
  const baselineRevision =
    baselineOptions.find((revision) => revision.id === baselineId) ??
    baselineOptions.find(
      (revision) => revision.versionNumber < (activeRevision?.versionNumber ?? 0)
    ) ??
    baselineOptions[0];
  const comparison = useCompareRevisionsQuery(
    isOpen && isComparing && activeRevision && baselineRevision
      ? { id: postId, baseId: baselineRevision.id, targetId: activeRevision.id }
      : skipToken
  );

  const openDialog = () => {
    setRestoreError(null);
    setRestoreConflict(false);
    setSelectedRevisionId(null);
    setBaselineId(null);
    setIsComparing(false);
    setIsOpen(true);
  };

  const closeDialog = () => {
    if (isReverting) return;
    setIsOpen(false);
    setRestoreRequest(null);
    setRestoreError(null);
  };

  const latestRevision = revisions[0];
  const canConfirmRestore = !!activeRevision && !!latestRevision && !isFetching && !isError;

  const confirmRestore = () => {
    if (!canConfirmRestore) return;
    setRestoreError(null);
    setRestoreConflict(false);
    setRestoreRequest({ revision: activeRevision, expectedRevision: latestRevision.versionNumber });
  };

  const restoreRevision = async () => {
    if (!restoreRequest || isReverting) return;

    const { revision, expectedRevision } = restoreRequest;
    setRestoreError(null);
    try {
      await revertPostRevision({ id: postId, revisionId: revision.id, expectedRevision }).unwrap();
    } catch (error) {
      if (error && typeof error === "object" && "status" in error && error.status === 409) {
        setRestoreRequest(null);
        setRestoreConflict(true);
        void refetch();
        return;
      }
      setRestoreError(getApiErrorMessage(error, t("error")));
      return;
    }

    setRestoreRequest(null);
    setIsOpen(false);
    toast.success(t("restored", { n: revision.versionNumber }));
    try {
      await onRestored?.();
    } catch {
      toast.danger(t("reload"));
    }
  };

  return (
    <>
      <Modal>
        <Button
          fullWidth
          variant="tertiary"
          isDisabled={isDisabled}
          onPress={openDialog}
          className="justify-start"
        >
          <Icon aria-hidden="true" className="size-4" icon={clockArrowRotateLeftIcon} />
          {t("history")}
        </Button>
        <Modal.Backdrop
          isOpen={isOpen}
          variant="blur"
          isDismissable={!isReverting}
          isKeyboardDismissDisabled={isReverting}
          onOpenChange={(nextIsOpen) => {
            if (nextIsOpen) openDialog();
            else closeDialog();
          }}
        >
          <Modal.Container size="lg">
            <Modal.Dialog
              aria-label={t("history")}
              className="max-h-[min(46rem,calc(100dvh-2rem))]"
            >
              <Modal.CloseTrigger isDisabled={isReverting} />
              <Modal.Header>
                <Modal.Heading>{t("history")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-4 overflow-hidden sm:grid sm:grid-cols-[minmax(11rem,1fr)_minmax(0,2fr)]">
                <section
                  aria-label={t("saved")}
                  className="max-h-44 min-h-0 shrink-0 overflow-y-auto sm:max-h-none"
                >
                  {isFetching ? (
                    <div className="flex min-h-32 items-center justify-center">
                      <Spinner size="sm" />
                    </div>
                  ) : isError ? (
                    <Alert status="danger">
                      <Alert.Content>
                        <Alert.Title>{t("failed")}</Alert.Title>
                        <Alert.Description>
                          <Button size="sm" variant="tertiary" onPress={() => void refetch()}>
                            {t("retry")}
                          </Button>
                        </Alert.Description>
                      </Alert.Content>
                    </Alert>
                  ) : revisions.length === 0 ? (
                    <p className="text-muted p-2 text-sm">{t("none")}</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {revisions.map((revision) => {
                        const isSelected = activeRevision?.id === revision.id;
                        return (
                          <Button
                            key={revision.id}
                            fullWidth
                            variant={isSelected ? "secondary" : "tertiary"}
                            className="h-auto justify-start"
                            aria-pressed={isSelected}
                            onPress={() => setSelectedRevisionId(revision.id)}
                          >
                            <span className="flex min-w-0 flex-col items-start gap-1">
                              <span className="text-foreground font-medium">
                                {t("version", { n: revision.versionNumber })}
                              </span>
                              <span className="text-muted truncate text-xs">
                                {formatRevisionDate(revision.createdAt)}
                              </span>
                              <span className="text-muted truncate text-xs">
                                {revision.createdBy}
                              </span>
                            </span>
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section aria-label={t("selected")} className="min-h-0 flex-1 overflow-y-auto">
                  {activeRevision ? (
                    <div className="flex min-w-0 flex-col gap-5">
                      <div className="space-y-2">
                        <p className="text-muted text-xs font-medium tracking-normal uppercase">
                          {t("selected")}
                        </p>
                        <h2 className="text-foreground text-xl font-semibold">
                          {activeRevision.title || t("untitled")}
                        </h2>
                        <p className="text-muted text-sm">
                          {t("version", { n: activeRevision.versionNumber })} ·{" "}
                          {formatRevisionDate(activeRevision.createdAt)}
                        </p>
                      </div>
                      <div className="border-default-200 flex flex-col gap-3 border-y py-4">
                        <p className="text-muted text-sm">
                          {t("by")}{" "}
                          <span className="text-foreground">{activeRevision.createdBy}</span>
                        </p>
                        {activeRevision.summary ? (
                          <p className="text-muted text-sm leading-6">{activeRevision.summary}</p>
                        ) : null}
                      </div>

                      {baselineRevision ? (
                        <div className="grid min-w-0 gap-4">
                          <div>
                            <Button
                              size="sm"
                              variant="secondary"
                              aria-expanded={isComparing}
                              aria-controls={isComparing ? comparisonId : undefined}
                              onPress={() => setIsComparing((current) => !current)}
                            >
                              {isComparing ? t("hide") : t("compare")}
                            </Button>
                          </div>
                          {isComparing ? (
                            <section
                              id={comparisonId}
                              aria-label={t("comparison")}
                              className="grid min-w-0 gap-4"
                            >
                              <Select
                                value={baselineRevision.id}
                                onChange={(key) => setBaselineId(key == null ? null : Number(key))}
                              >
                                <Label>{t("baseline")}</Label>
                                <Select.Trigger>
                                  <Select.Value />
                                  <Select.Indicator />
                                </Select.Trigger>
                                <Select.Popover>
                                  <ListBox>
                                    {baselineOptions.map((revision) => (
                                      <ListBox.Item
                                        key={revision.id}
                                        id={revision.id}
                                        textValue={t("version", { n: revision.versionNumber })}
                                      >
                                        {t("version", { n: revision.versionNumber })}
                                        <ListBox.ItemIndicator />
                                      </ListBox.Item>
                                    ))}
                                  </ListBox>
                                </Select.Popover>
                              </Select>
                              <p className="text-muted text-sm">
                                {t("direction", {
                                  from: baselineRevision.versionNumber,
                                  to: activeRevision.versionNumber,
                                })}
                              </p>
                              {comparison.isFetching ? (
                                <div
                                  role="status"
                                  className="text-muted flex items-center gap-2 text-sm"
                                >
                                  <Spinner size="sm" />
                                  {t("loading")}
                                </div>
                              ) : comparison.isError || !comparison.currentData ? (
                                <Alert status="danger">
                                  <Alert.Content>
                                    <Alert.Title>{t("compareFailed")}</Alert.Title>
                                    <Alert.Description>
                                      <Button
                                        size="sm"
                                        variant="tertiary"
                                        onPress={() => void comparison.refetch()}
                                      >
                                        {t("retryCompare")}
                                      </Button>
                                    </Alert.Description>
                                  </Alert.Content>
                                </Alert>
                              ) : (
                                <RevisionComparison
                                  diff={comparison.currentData}
                                  baseVersion={baselineRevision.versionNumber}
                                  targetVersion={activeRevision.versionNumber}
                                />
                              )}
                            </section>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="text-muted flex h-full min-h-48 items-center justify-center p-6 text-center text-sm">
                      {t("choose")}
                    </div>
                  )}
                </section>
              </Modal.Body>
              {restoreConflict ? (
                <Alert status="warning">
                  <Alert.Content>
                    <Alert.Title>{t("newer")}</Alert.Title>
                    <Alert.Description>{t("check")}</Alert.Description>
                  </Alert.Content>
                </Alert>
              ) : null}
              <Modal.Footer>
                <Button variant="tertiary" onPress={closeDialog} isDisabled={isReverting}>
                  {t("close")}
                </Button>
                <Button
                  variant="primary"
                  onPress={confirmRestore}
                  isDisabled={!canConfirmRestore || isReverting}
                >
                  {t("restoreSelected")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={restoreRequest !== null}
          variant="blur"
          isKeyboardDismissDisabled={isReverting}
          onOpenChange={(nextIsOpen) => {
            if (!nextIsOpen && !isReverting) setRestoreRequest(null);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog>
              <AlertDialog.Header>
                <AlertDialog.Icon status="warning" />
                <AlertDialog.Heading>{t("confirm")}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p className="text-sm">
                  {restoreRequest &&
                    t("warning", {
                      from: restoreRequest.revision.versionNumber,
                      to: restoreRequest.expectedRevision,
                    })}
                </p>
                {restoreError ? (
                  <Alert status="danger">
                    <Alert.Content>
                      <Alert.Title>{t("restoreFailed")}</Alert.Title>
                      <Alert.Description>{restoreError}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  size="sm"
                  variant="tertiary"
                  onPress={() => setRestoreRequest(null)}
                  isDisabled={isReverting}
                >
                  {t("cancel")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onPress={() => void restoreRevision()}
                  isPending={isReverting}
                >
                  {({ isPending }) => (
                    <>
                      {isPending ? <Spinner color="current" size="sm" /> : null}
                      {t("restore")}
                    </>
                  )}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </>
  );
}
