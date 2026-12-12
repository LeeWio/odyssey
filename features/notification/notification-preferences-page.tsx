"use client";

import bellIcon from "@iconify-icons/gravity-ui/bell";
import envelopeIcon from "@iconify-icons/gravity-ui/envelope";
import { Icon } from "@iconify/react";

import { EmptyState } from "@heroui-pro/react";
import { Button, Card, Chip, Skeleton, Switch, Typography } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { selectIsAuthenticated } from "@/lib/features/auth";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationCategoryPreference,
  useGetMyNotificationCategoryPreferencesQuery,
  useReplaceMyNotificationCategoryPreferencesMutation,
} from "@/lib/features/notification";
import { setLoginOpen } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { PageFrame } from "@/components/layout/page-frame";

const PREFERENCE_ROWS: {
  category: NotificationCategory;
  descriptionKey:
    | "commentsDescription"
    | "followsDescription"
    | "creatorDescription"
    | "moderationDescription"
    | "reportsDescription"
    | "operationsDescription";
  titleKey:
    | "commentsTitle"
    | "followsTitle"
    | "creatorTitle"
    | "moderationTitle"
    | "reportsTitle"
    | "operationsTitle";
}[] = [
  {
    category: "COMMENT",
    descriptionKey: "commentsDescription",
    titleKey: "commentsTitle",
  },
  {
    category: "CATEGORY_POST",
    descriptionKey: "followsDescription",
    titleKey: "followsTitle",
  },
  {
    category: "CREATOR",
    descriptionKey: "creatorDescription",
    titleKey: "creatorTitle",
  },
  {
    category: "MODERATION",
    descriptionKey: "moderationDescription",
    titleKey: "moderationTitle",
  },
  {
    category: "REPORT",
    descriptionKey: "reportsDescription",
    titleKey: "reportsTitle",
  },
  {
    category: "OPERATIONS",
    descriptionKey: "operationsDescription",
    titleKey: "operationsTitle",
  },
];

function NotificationPreferencesSkeleton() {
  const t = useTranslations("Notifications");
  return (
    <Card variant="secondary" role="status" aria-label={t("loadingPreferences")}>
      <span className="sr-only">{t("loadingPreferencesStatus")}</span>
      <Card.Header>
        <Skeleton className="h-5 w-40 rounded-lg" />
        <Skeleton className="h-4 w-72 rounded-lg" />
      </Card.Header>
      <Card.Content className="gap-6">
        {Array.from({ length: NOTIFICATION_CATEGORIES.length }, (_, index) => (
          <div key={index} className="flex items-center justify-between gap-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-48 rounded-lg" />
              <Skeleton className="h-4 w-72 rounded-lg" />
            </div>
            <div className="flex gap-4">
              <Skeleton className="h-6 w-10 rounded-full" />
              <Skeleton className="h-6 w-10 rounded-full" />
            </div>
          </div>
        ))}
      </Card.Content>
    </Card>
  );
}

function PreferenceSwitch({
  isSelected,
  label,
  onChange,
}: {
  isSelected: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <Switch aria-label={label} isSelected={isSelected} onChange={onChange}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}

export function NotificationPreferencesPage() {
  const t = useTranslations("Notifications");
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const preferences = useGetMyNotificationCategoryPreferencesQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [updatePreferences, { isLoading: isSaving }] =
    useReplaceMyNotificationCategoryPreferencesMutation();
  const [draft, setDraft] = useState<NotificationCategoryPreference["categories"] | null>(null);
  const saving = useRef(false);

  if (!isAuthenticated) {
    return (
      <PageFrame className="bg-background flex items-start pt-8">
        <div className="w-full max-w-md">
          <EmptyState size="lg">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Icon icon={bellIcon} aria-hidden="true" />
              </EmptyState.Media>
              <EmptyState.Title>{t("preferencesSignInTitle")}</EmptyState.Title>
              <EmptyState.Description>{t("preferencesSignInDescription")}</EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button onPress={() => dispatch(setLoginOpen(true))}>{t("signIn")}</Button>
            </EmptyState.Content>
          </EmptyState>
        </div>
      </PageFrame>
    );
  }

  const updateDraft = (
    category: NotificationCategory,
    channel: "inAppEnabled" | "emailEnabled",
    value: boolean
  ) => {
    setDraft((current) => {
      const base = current ?? preferences.currentData?.categories;
      if (!base) return current;
      return {
        ...base,
        [category]: { ...base[category], [channel]: value, inherited: false },
      };
    });
  };

  const resetCategory = (category: NotificationCategory) => {
    setDraft((current) => {
      const base = current ?? preferences.currentData?.categories;
      if (!base?.[category] || base[category].inherited) return current;
      return {
        ...base,
        [category]: { ...base[category], inherited: true },
      };
    });
  };

  const handleSave = async () => {
    if (saving.current || !currentPreferences || !isDirty) return;
    saving.current = true;
    const submitted = currentPreferences;
    try {
      const saved = await updatePreferences(submitted).unwrap();
      setDraft((current) => {
        if (!current || current === submitted) return null;
        // Adopt the server result, retaining only category edits made after submission.
        const remaining = { ...saved.categories };
        for (const category of NOTIFICATION_CATEGORIES) {
          const latest = current[category];
          const sent = submitted[category];
          if (
            latest.inAppEnabled !== sent.inAppEnabled ||
            latest.emailEnabled !== sent.emailEnabled ||
            latest.inherited !== sent.inherited
          ) {
            remaining[category] = latest;
          }
        }
        return remaining;
      });
    } catch {
      // The mutation reports the API error. Preserve the draft for retry.
    } finally {
      saving.current = false;
    }
  };

  // `data` may retain the last successful query snapshot after a failed
  // refresh; currentData includes the confirmed mutation's cache update.
  const savedPreferences = preferences.currentData?.categories;
  const currentPreferences = draft ?? savedPreferences;
  const isDirty =
    draft !== null &&
    savedPreferences !== undefined &&
    NOTIFICATION_CATEGORIES.some((category) => {
      const next = draft[category];
      const saved = savedPreferences[category];
      return (
        next.inAppEnabled !== saved.inAppEnabled ||
        next.emailEnabled !== saved.emailEnabled ||
        next.inherited !== saved.inherited
      );
    });

  return (
    <PageFrame className="bg-background">
      <div className="flex w-full flex-col gap-10">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-xl">
            <Chip size="sm">{t("deliveryControls")}</Chip>
            <Typography
              type="h1"
              weight="bold"
              className="mt-4 text-[clamp(2.75rem,6vw,5.5rem)] leading-[0.92] tracking-[-0.045em] text-balance"
            >
              {t("title")}
            </Typography>
            <Typography color="muted" type="body" className="mt-4 leading-7">
              {t("preferencesDescription")}
            </Typography>
          </div>
        </header>

        <section aria-label={t("deliveryPreferences")}>
          {!currentPreferences && (preferences.isLoading || preferences.isFetching) ? (
            <NotificationPreferencesSkeleton />
          ) : null}
          {preferences.isError && !preferences.isFetching ? (
            <Card variant="secondary">
              <Card.Header>
                <Card.Title>{t("preferencesUnavailable")}</Card.Title>
                <Card.Description>{t("tryAgainHint")}</Card.Description>
              </Card.Header>
              <Card.Footer>
                <Button variant="ghost" onPress={() => preferences.refetch()}>
                  {t("tryAgain")}
                </Button>
              </Card.Footer>
            </Card>
          ) : null}
          {currentPreferences ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-4">
                {PREFERENCE_ROWS.map((row) => {
                  const title = t(row.titleKey);
                  const channels = currentPreferences[row.category];
                  return (
                    <Card key={row.category} className="h-full" variant="secondary">
                      <Card.Header className="gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Card.Title className="text-base">{title}</Card.Title>
                          {channels.inherited ? (
                            <span className="text-muted text-xs">{t("inherited")}</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onPress={() => resetCategory(row.category)}
                            >
                              {t("useDefault")}
                            </Button>
                          )}
                        </div>
                        <Card.Description className="leading-6">
                          {t(row.descriptionKey)}
                        </Card.Description>
                      </Card.Header>
                      <Card.Footer className="justify-between">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-muted">{t("inApp")}</span>
                          <PreferenceSwitch
                            isSelected={channels.inAppEnabled}
                            label={t("inAppNamed", { title })}
                            onChange={(value) => updateDraft(row.category, "inAppEnabled", value)}
                          />
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-muted">{t("email")}</span>
                          <PreferenceSwitch
                            isSelected={channels.emailEnabled}
                            label={t("emailNamed", { title })}
                            onChange={(value) => updateDraft(row.category, "emailEnabled", value)}
                          />
                        </div>
                      </Card.Footer>
                    </Card>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-muted flex items-center gap-2 text-xs">
                  <Icon icon={envelopeIcon} aria-hidden="true" className="size-4" />{" "}
                  {t("emailOptIn")}
                </div>
                <Button isDisabled={!isDirty || isSaving} isPending={isSaving} onPress={handleSave}>
                  {t("savePreferences")}
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </PageFrame>
  );
}
