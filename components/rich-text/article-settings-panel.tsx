"use client";

import { Alert, Button, Card, Disclosure, Spinner } from "@heroui/react";
import { type Ref, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";

import { ShaderBackgroundPreview } from "@/components/shader-background/shader-background-preview";
import { EntryContextFields } from "@/components/ui/entry-context-fields";
import type { PostRequest } from "@/lib/features/post";

import { PublishingWorkflow } from "./publishing-workflow";
import { RevisionHistoryDialog } from "./revision-history-dialog";
import { blocksArticleSave, type MediaValidationIssue } from "./utils/document-normalizer";
import { ArticleDetailsFields, OrganizationFields, FeaturedField } from "./rich-text-form";
import { ArticleMusicEditor } from "./article-music-editor";

interface SettingsProps {
  checks?: React.ReactNode;
  data: Partial<PostRequest>;
  isDisabled: boolean;
  isExistingPost: boolean;
  isWorkflowDisabled: boolean;
  isPending: boolean;
  mediaIssue?: MediaValidationIssue;
  titleMissing: boolean;
  titleInput: Ref<HTMLInputElement>;
  slugMissing: boolean;
  slugInput: Ref<HTMLInputElement>;
  onLocateMedia: (issue: MediaValidationIssue) => void;
  onChange: (data: Partial<PostRequest>) => void;
  onMusicChange: (music: Partial<PostRequest>["music"]) => void;
  onMusicPending: (pending: boolean) => void;
  musicPending: boolean;
  onRetrySave: () => void;
  onSave: (status: "DRAFT" | "PUBLISHED") => void;
  onWorkflowCompleted: () => Promise<void>;
  postId?: number;
  saveError: string | null;
  scheduledAt?: string;
  validatePublication: () => string | null;
}

export function ArticleSettingsPanel({ isOpen, ...props }: SettingsProps & { isOpen: boolean }) {
  return <AnimatePresence>{isOpen && <SettingsMotion {...props} />}</AnimatePresence>;
}

function SettingsMotion({
  checks,
  data,
  isDisabled,
  isExistingPost,
  isPending,
  isWorkflowDisabled,
  mediaIssue,
  onLocateMedia,
  titleMissing,
  titleInput,
  slugMissing,
  slugInput,
  onChange,
  onMusicChange,
  onMusicPending,
  musicPending,
  onRetrySave,
  onSave,
  onWorkflowCompleted,
  postId,
  saveError,
  scheduledAt,
  validatePublication,
}: SettingsProps) {
  const [weatherPending, setWeatherPending] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const reducedMotion = useReducedMotion() ?? false;
  const present = useIsPresent();
  const t = useTranslations("EditorDraft");
  return (
    <motion.section
      aria-label={t("articleSettings")}
      inert={!present}
      className="absolute inset-0 z-30 mx-auto flex max-w-5xl flex-col"
      initial={{ opacity: 0, x: reducedMotion ? 0 : 6 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, transition: { duration: reducedMotion ? 0 : 0.09 } }}
      transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
    >
      <div
        inert={isDisabled}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto xl:flex-row xl:items-start"
      >
        <div className="contents xl:flex xl:min-w-0 xl:flex-1 xl:flex-col xl:gap-4">
          <SettingsSection className="order-1 xl:order-none">
            <ArticleDetailsFields
              data={data}
              titleInput={titleInput}
              titleMissing={titleMissing}
              slugInput={slugInput}
              slugMissing={slugMissing}
              onChange={onChange}
            />
          </SettingsSection>
          {checks}
          <SettingsSection className="order-2 xl:order-none">
            <EntryContextFields
              value={data.entryContext}
              onWeatherPendingChange={setWeatherPending}
              onChange={(entryContext) => onChange({ ...data, entryContext })}
            />
          </SettingsSection>
          <SettingsSection className="order-2 xl:order-none">
            <Disclosure isExpanded={organizing} onExpandedChange={setOrganizing}>
              <Disclosure.Heading>
                <Disclosure.Trigger className="flex w-full items-center justify-between">
                  {t("organization")}
                  <Disclosure.Indicator />
                </Disclosure.Trigger>
              </Disclosure.Heading>
              <Disclosure.Content>
                {organizing && <OrganizationFields data={data} onChange={onChange} />}
              </Disclosure.Content>
            </Disclosure>
          </SettingsSection>
        </div>
        <div className="contents xl:flex xl:min-w-0 xl:flex-1 xl:flex-col xl:gap-4">
          <SettingsSection className="order-3 xl:order-none">
            <Disclosure>
              <Disclosure.Heading>
                <Disclosure.Trigger className="flex w-full items-center justify-between">
                  {t("coverAppearance")}
                  <Disclosure.Indicator />
                </Disclosure.Trigger>
              </Disclosure.Heading>
              <Disclosure.Content>
                <ShaderBackgroundPreview
                  value={data.shaderPreset}
                  onChange={(presetId) => onChange({ ...data, shaderPreset: presetId })}
                />
              </Disclosure.Content>
            </Disclosure>
          </SettingsSection>
          <SettingsSection className="order-4 xl:order-none">
            <ArticleMusicEditor
              value={data.music}
              isDisabled={isDisabled}
              onChange={onMusicChange}
              onPending={onMusicPending}
            />
          </SettingsSection>
          <SettingsSection className="order-5 xl:order-none">
            <FeaturedField data={data} onChange={onChange} />
            {isExistingPost && postId ? (
              <div className="border-separator mt-4 flex flex-col gap-4 border-t pt-4">
                <RevisionHistoryDialog
                  isDisabled={isWorkflowDisabled}
                  postId={postId}
                  onRestored={() => void onWorkflowCompleted()}
                />
                <PublishingWorkflow
                  isDisabled={isWorkflowDisabled}
                  postId={postId}
                  scheduledAt={scheduledAt}
                  status={data.status || "DRAFT"}
                  onCompleted={onWorkflowCompleted}
                  validatePublication={validatePublication}
                  onStatusChange={(status) => onChange({ ...data, status })}
                />
              </div>
            ) : null}
          </SettingsSection>
        </div>
      </div>
      <div className="border-separator mt-4 flex flex-col gap-3 border-t pt-4">
        {saveError ? (
          <Alert status="danger">
            <Alert.Content>
              <Alert.Title>{t("saveFailed")}</Alert.Title>
              <Alert.Description>{saveError}</Alert.Description>
              <Button
                className="self-start"
                size="sm"
                isDisabled={isDisabled || musicPending}
                variant="tertiary"
                onPress={onRetrySave}
              >
                {t("retry")}
              </Button>
            </Alert.Content>
          </Alert>
        ) : null}
        {mediaIssue ? (
          <Alert status="warning">
            <Alert.Content>
              <Alert.Title>{t("mediaAttention")}</Alert.Title>
              <Alert.Description>{t(`mediaIssues.${mediaIssue.code}`)}</Alert.Description>
              <Button
                className="self-start"
                size="sm"
                variant="secondary"
                isDisabled={isDisabled || musicPending}
                onPress={() => onLocateMedia(mediaIssue)}
              >
                {t("locateMedia")}
              </Button>
            </Alert.Content>
          </Alert>
        ) : null}
        <div className="flex items-center justify-end gap-2">
          <Button
            className="flex-1 sm:flex-none"
            isDisabled={
              isDisabled ||
              musicPending ||
              weatherPending ||
              Boolean(mediaIssue && blocksArticleSave(mediaIssue))
            }
            isPending={isPending && !musicPending}
            variant="secondary"
            onPress={() => onSave("DRAFT")}
          >
            {({ isPending: pending }) => (
              <>
                {pending ? <Spinner color="current" size="sm" /> : null}
                {t("saveDraft")}
              </>
            )}
          </Button>
          <Button
            className="flex-1 sm:flex-none"
            isDisabled={isDisabled || musicPending || weatherPending || Boolean(mediaIssue)}
            isPending={isPending && !musicPending}
            variant="primary"
            onPress={() => onSave("PUBLISHED")}
          >
            {({ isPending: pending }) => (
              <>
                {pending ? <Spinner color="current" size="sm" /> : null}
                {t(data.status === "PUBLISHED" ? "updateArticle" : "publishArticle")}
              </>
            )}
          </Button>
        </div>
      </div>
    </motion.section>
  );
}

function SettingsSection({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className ? `h-auto ${className}` : "h-auto"} variant="secondary">
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}
