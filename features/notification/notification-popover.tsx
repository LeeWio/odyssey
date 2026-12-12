"use client";

import arrowRightIcon from "@iconify-icons/gravity-ui/arrow-right";
import bellIcon from "@iconify-icons/gravity-ui/bell";
import checkIcon from "@iconify-icons/gravity-ui/check";
import slidersIcon from "@iconify-icons/gravity-ui/sliders";
import { EmptyState, ListView, Segment } from "@heroui-pro/react";
import {
  Avatar,
  Badge,
  Button,
  Chip,
  Popover,
  ScrollShadow,
  Skeleton,
  Tooltip,
  Typography,
} from "@heroui/react";
import { Icon } from "@iconify/react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type Key, useState } from "react";

import {
  type NotificationCategory,
  type NotificationResponse,
  useGetMyNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/lib/features/notification";
import { NotificationCategoryFilter } from "./notification-category-filter";
import { RegistrationDecision, reviewTarget } from "./notification-category-list";
import {
  getNotificationDestination,
  getNotificationIcon,
  navigateToNotificationReader,
} from "@/lib/notification-presentation";
import { useRelativeTime } from "@/lib/relative-time";
import { useDashboardNavigation } from "@/lib/hooks/use-dashboard-navigation";
import { useNotificationActions } from "./use-notification-actions";

const POPOVER_PAGE_SIZE = 8;

function actorInitial(notification: NotificationResponse) {
  const source = notification.title?.trim() || notification.content?.trim() || "";
  const initial = Array.from(source)[0];
  return initial ? initial.toUpperCase() : null;
}

function NotificationPopoverSkeleton() {
  const t = useTranslations("Notifications");
  return (
    <div aria-busy="true" aria-label={t("loading")} className="flex flex-col" role="status">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5 rounded-md" />
            <Skeleton className="h-3 w-full rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationPopoverEmptyState({
  category,
  onViewHistory,
  unreadOnly,
}: {
  category?: NotificationCategory;
  onViewHistory: () => void;
  unreadOnly: boolean;
}) {
  const t = useTranslations("Notifications");
  const categoryLabel = category ? t(`category.${category}`) : undefined;
  const title = categoryLabel
    ? unreadOnly
      ? t("emptyCategoryUnread", { category: categoryLabel })
      : t("emptyCategoryTitle", { category: categoryLabel })
    : unreadOnly
      ? t("caughtUp")
      : t("emptyInboxTitle");
  const description = categoryLabel
    ? t("emptyCategoryDescription")
    : unreadOnly
      ? t("caughtUpHint")
      : t("popoverEmptyHint");

  return (
    <EmptyState size="sm">
      <EmptyState.Header>
        <EmptyState.Media variant="icon">
          <Icon icon={checkIcon} aria-hidden="true" />
        </EmptyState.Media>
        <EmptyState.Title>{title}</EmptyState.Title>
        <EmptyState.Description>{description}</EmptyState.Description>
      </EmptyState.Header>
      <EmptyState.Content>
        <Button size="sm" variant="secondary" onPress={onViewHistory}>
          {t("viewHistory")}
        </Button>
      </EmptyState.Content>
    </EmptyState>
  );
}

function NotificationFeedItem({
  deciding,
  disabled,
  notification,
  onOpen,
}: {
  deciding: boolean;
  disabled: boolean;
  notification: NotificationResponse;
  onOpen: (notification: NotificationResponse) => void;
}) {
  const t = useTranslations("Notifications");
  const formatRelativeTime = useRelativeTime();
  const title =
    notification.titleKey && t.has(notification.titleKey)
      ? t(notification.titleKey, notification.messageArgs as Record<string, string | number | Date>)
      : notification.title || t("typeFallback");
  const content =
    notification.contentKey && t.has(notification.contentKey)
      ? t(
          notification.contentKey,
          notification.messageArgs as Record<string, string | number | Date>
        )
      : notification.content || t("genericContent");
  const initial = actorInitial(notification);
  const showReview = reviewTarget(notification) !== null && !notification.completedAt;
  const pending = deciding || disabled;

  return (
    <ListView.Item id={notification.id} isDisabled={pending} textValue={`${title}. ${content}`}>
      <ListView.ItemContent className="items-start">
        <Avatar size="sm">
          {initial ? (
            <Avatar.Fallback>{initial}</Avatar.Fallback>
          ) : (
            <Avatar.Fallback>
              <Icon aria-hidden="true" icon={getNotificationIcon(notification.type)} />
            </Avatar.Fallback>
          )}
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="min-w-0">
            <ListView.Title>{title}</ListView.Title>
            <Typography color="muted" type="body-xs">
              <time dateTime={notification.createdAt}>
                {formatRelativeTime(notification.createdAt)}
              </time>
              {" · "}
              {content}
            </Typography>
          </div>
          {showReview ? (
            <RegistrationDecision disabled={disabled} notification={notification} />
          ) : null}
        </div>
      </ListView.ItemContent>
      <ListView.ItemAction className={showReview ? "self-start" : undefined}>
        <Tooltip>
          <Button
            isIconOnly
            aria-label={title}
            isDisabled={pending}
            isPending={deciding}
            size="sm"
            variant="ghost"
            onPress={() => onOpen(notification)}
          >
            <Icon aria-hidden="true" icon={arrowRightIcon} />
          </Button>
          <Tooltip.Content>{t("action.VIEW")}</Tooltip.Content>
        </Tooltip>
      </ListView.ItemAction>
    </ListView.Item>
  );
}

export function NotificationPopover() {
  const t = useTranslations("Notifications");
  const locale = useLocale();
  const router = useRouter();
  const { openDashboard } = useDashboardNavigation();
  const [isOpen, setIsOpen] = useState(false);
  const [category, setCategory] = useState<NotificationCategory>();
  const [unreadOnly, setUnreadOnly] = useState(true);
  const { pendingActions, pendingBulkAction, run, runBulk } = useNotificationActions();
  const { data: unreadCount = 0 } = useGetUnreadNotificationCountQuery(undefined, {
    pollingInterval: 60_000,
  });
  const notifications = useGetMyNotificationsQuery(
    {
      unreadOnly,
      category,
      page: 0,
      size: POPOVER_PAGE_SIZE,
      sort: ["createdAt,desc"],
    },
    { skip: !isOpen }
  );
  const [markNotificationAsRead] = useMarkNotificationAsReadMutation();
  const [markAllNotificationsAsRead] = useMarkAllNotificationsAsReadMutation();
  const currentPage = notifications.currentData;
  const notificationEntries = currentPage?.list ?? [];
  const visibleTotal = currentPage?.total;
  const isLoadingList = notifications.isLoading || (notifications.isFetching && !currentPage);
  const pendingReviewCount = notificationEntries.filter(
    (notification) => reviewTarget(notification) !== null && !notification.completedAt
  ).length;

  const navigateToNotification = (notification: NotificationResponse) => {
    const destination = getNotificationDestination(notification);
    if (!destination) return;

    if (destination.kind === "dashboard") {
      openDashboard(destination.path);
    } else if (destination.kind === "reader") {
      navigateToNotificationReader(destination.href, router.push);
    } else {
      window.open(destination.href, "_blank", "noopener,noreferrer");
    }
  };

  const handleNotificationPress = async (notification: NotificationResponse) => {
    const destination = getNotificationDestination(notification);
    await run(notification.id, "read", async () => {
      if (!notification.read) await markNotificationAsRead(notification.id).unwrap();
      if (destination) {
        setIsOpen(false);
        navigateToNotification(notification);
      }
    });
  };

  const handleMarkAllRead = () => runBulk("read-all", () => markAllNotificationsAsRead().unwrap());

  const openCenter = () => {
    setIsOpen(false);
    router.push("/notifications");
  };

  const statusChip =
    category === "MODERATION" && pendingReviewCount > 0
      ? t("pendingReviewCount", { count: pendingReviewCount })
      : t("unreadChip", { count: unreadCount });

  return (
    <Badge.Anchor>
      <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
        <Tooltip delay={500} closeDelay={100}>
          <Button
            isIconOnly
            aria-label={unreadCount > 0 ? t("unreadCount", { count: unreadCount }) : t("title")}
            size="sm"
            variant="ghost"
          >
            <Icon icon={bellIcon} aria-hidden="true" />
          </Button>
          <Tooltip.Content placement="bottom" offset={8}>
            {t("title")}
          </Tooltip.Content>
        </Tooltip>

        <Popover.Content className="w-[440px] max-w-[calc(100vw-1.5rem)]" placement="bottom end">
          <Popover.Dialog className="flex max-h-[min(32rem,80dvh)] flex-col gap-3 overflow-hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Popover.Heading>{t("activityFeed")}</Popover.Heading>
                <Chip
                  color={
                    pendingReviewCount > 0 && category === "MODERATION" ? "warning" : "default"
                  }
                  size="sm"
                  variant="soft"
                >
                  <Chip.Label>{statusChip}</Chip.Label>
                </Chip>
              </div>
              <Segment
                aria-label={t("views")}
                selectedKey={unreadOnly ? "unread" : "all"}
                size="sm"
                onSelectionChange={(key: Key) => setUnreadOnly(key === "unread")}
              >
                <Segment.Item id="unread">{t("unreadTab")}</Segment.Item>
                <Segment.Item id="all">{t("all")}</Segment.Item>
              </Segment>
            </div>
            <NotificationCategoryFilter category={category} onCategoryChange={setCategory} />
            <ScrollShadow className="max-h-64" hideScrollBar orientation="vertical">
              {isLoadingList ? <NotificationPopoverSkeleton /> : null}
              {!isLoadingList && notifications.isError ? (
                <EmptyState size="sm">
                  <EmptyState.Header>
                    <EmptyState.Media variant="icon">
                      <Icon icon={bellIcon} aria-hidden="true" />
                    </EmptyState.Media>
                    <EmptyState.Title>{t("loadFailed")}</EmptyState.Title>
                    <EmptyState.Description>{t("tryAgainHint")}</EmptyState.Description>
                  </EmptyState.Header>
                  <EmptyState.Content>
                    <Button size="sm" variant="secondary" onPress={() => notifications.refetch()}>
                      {t("tryAgain")}
                    </Button>
                  </EmptyState.Content>
                </EmptyState>
              ) : null}
              {!isLoadingList && !notifications.isError && notificationEntries.length === 0 ? (
                <NotificationPopoverEmptyState
                  category={category}
                  unreadOnly={unreadOnly}
                  onViewHistory={openCenter}
                />
              ) : null}
              {!isLoadingList && !notifications.isError && notificationEntries.length > 0 ? (
                <ListView aria-label={t("activityFeed")} selectionMode="none" variant="secondary">
                  {notificationEntries.map((notification) => (
                    <NotificationFeedItem
                      key={notification.id}
                      deciding={pendingActions.has(notification.id)}
                      disabled={pendingBulkAction !== null}
                      notification={notification}
                      onOpen={(entry) => void handleNotificationPress(entry)}
                    />
                  ))}
                </ListView>
              ) : null}
            </ScrollShadow>
            <div className="flex items-center justify-between gap-2">
              <Typography className="sr-only" type="body-sm">
                {visibleTotal
                  ? t("totalUpdates", { count: visibleTotal.toLocaleString(locale) })
                  : t("activityInbox")}
              </Typography>
              <Button
                size="sm"
                variant="tertiary"
                onPress={() => {
                  setIsOpen(false);
                  router.push("/notifications/settings");
                }}
              >
                <Icon aria-hidden="true" icon={slidersIcon} />
                {t("preferences")}
              </Button>
              <div className="flex items-center gap-1">
                <Tooltip>
                  <Button
                    isIconOnly
                    aria-label={t("markAllAria")}
                    isDisabled={
                      unreadCount === 0 || pendingBulkAction !== null || pendingActions.size > 0
                    }
                    isPending={pendingBulkAction === "read-all"}
                    size="sm"
                    variant="ghost"
                    onPress={handleMarkAllRead}
                  >
                    <Icon icon={checkIcon} aria-hidden="true" />
                  </Button>
                  <Tooltip.Content>{t("markAllRead")}</Tooltip.Content>
                </Tooltip>
                <Button size="sm" variant="ghost" onPress={openCenter}>
                  {t("enterCenter")}
                  <Icon aria-hidden="true" icon={arrowRightIcon} />
                </Button>
              </div>
            </div>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>

      {unreadCount > 0 ? (
        <Badge color="danger" placement="top-right" size="sm">
          {unreadCount > 99 ? "99+" : unreadCount}
        </Badge>
      ) : null}
    </Badge.Anchor>
  );
}
