"use client";

import wrapTextIcon from "@iconify-icons/lucide/wrap-text";
import { ActionBar as Bar } from "@heroui-pro/react";
import { Separator, ToggleButton, Tooltip } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { useMounted } from "@mantine/hooks";
import { useRef, useState, type RefObject } from "react";

import { cn } from "@/lib/utils";
import { useReadingProgress } from "../article/use-reading-progress";

import { CollectionMenu } from "./collection-menu";
import { CommentAction } from "./comment-action";
import { LikeAction } from "./like-action";
import { BackAction, LibraryAction, ProgressAction } from "./article-navigation";
import { OutlineAction } from "./outline-action";
import { ShareAction } from "./share-action";
import type { Target } from "./target";
import { useEngagement } from "./use-engagement";
import { useVisibility } from "./use-visibility";

interface ArticleActionBarProps {
  article: Target;
  articleEndRef: RefObject<HTMLElement | null>;
  isRefreshing?: boolean;
  trackProgress?: boolean;
  wrapCode?: boolean;
  onWrapCodeChange?: (enabled: boolean) => void;
}

export function ArticleActionBar(props: ArticleActionBarProps) {
  const mounted = useMounted();
  return mounted ? <ReadingActions {...props} /> : null;
}

function ReadingActions({
  article,
  articleEndRef,
  isRefreshing = false,
  trackProgress = false,
  wrapCode = false,
  onWrapCodeChange,
}: ArticleActionBarProps) {
  const t = useTranslations("Article");
  const rootRef = useRef<HTMLDivElement>(null);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const { isEngaged, report } = useEngagement();
  const { isOpen, progress } = useVisibility({
    actionBarRef: rootRef,
    articleEndRef,
    isEngaged: isEngaged || isRefreshing,
    isFocusWithin,
  });

  useReadingProgress({ enabled: trackProgress, postId: article.id, progress });

  return (
    <div
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsFocusWithin(false);
      }}
      onFocus={() => setIsFocusWithin(true)}
    >
      <Bar
        aria-label={t("controls")}
        isOpen={isOpen}
        className={cn("max-w-[calc(100vw-1rem)]", onWrapCodeChange && "max-sm:gap-0.5")}
      >
        <Bar.Prefix>
          <BackAction />
        </Bar.Prefix>
        <Separator orientation="vertical" />
        <Bar.Content
          className={cn("min-w-0 flex-wrap justify-center", onWrapCodeChange && "max-sm:gap-x-0")}
        >
          <OutlineAction report={report} />
          {onWrapCodeChange && (
            <Tooltip delay={100}>
              <ToggleButton
                aria-label={t("wrapCode")}
                isIconOnly
                isSelected={wrapCode}
                onChange={onWrapCodeChange}
                size="sm"
                variant="ghost"
              >
                <Icon aria-hidden="true" className="size-4" icon={wrapTextIcon} />
              </ToggleButton>
              <Tooltip.Content>{t("wrapCode")}</Tooltip.Content>
            </Tooltip>
          )}
          <LikeAction article={article} report={report} />
          <ShareAction article={article} report={report} />
          <LibraryAction />
          <CommentAction postId={article.id} report={report} />
          <CollectionMenu article={article} isRefreshing={isRefreshing} report={report} />
        </Bar.Content>
        <Separator orientation="vertical" />
        <Bar.Suffix>
          <ProgressAction progress={progress} />
        </Bar.Suffix>
      </Bar>
    </div>
  );
}
