"use client";

import { actionBarVariants, audioPlayerVariants } from "@heroui-pro/react";
import { CloseButton, Separator, Toolbar, toolbarVariants, Typography } from "@heroui/react";
import { Icon } from "@iconify/react";
import { useMediaQuery, useMounted, useResizeObserver } from "@mantine/hooks";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { selectIsMiniPlayerOpen, setMiniPlayerOpen } from "@/lib/features/ui";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useArticleOutline } from "../article/article-outline";
import { useReadingProgress } from "../article/use-reading-progress";

import { BackAction, LibraryAction, ProgressAction } from "./article-navigation";
import { CollectionMenu } from "./collection-menu";
import { CommentPanel } from "./comment-panel";
import { LikeAction } from "./like-action";
import { OutlinePanel, useOutlineJump } from "./outline-action";
import { actionIcons, PanelAction } from "./panel-action";
import { PanelHandle } from "./panel-handle";
import { ShareAction } from "./share-action";
import type { Target } from "./target";
import { useEngagement } from "./use-engagement";
import { usePanelReveal, useReadingSurface } from "./use-reading-surface";
import { useVisibility } from "./use-visibility";

// Portals retain AudioPlayer context but need its CSS scope at the destination.
const audioScope = audioPlayerVariants({ variant: "compact", color: "current" }).base({
  className: "contents",
});
// Retain the ActionBar's attached Toolbar skin in every mode. Only the row
// of reading actions owns toolbar semantics and arrow-key navigation.
const bar = actionBarVariants();
const shell = toolbarVariants({
  isAttached: true,
  className: bar.wrapper({ className: "relative max-w-[calc(100vw-1rem)] overflow-clip" }),
});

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
  return mounted ? <ReadingActions key={props.article.id} {...props} /> : null;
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
  const music = useTranslations("MusicPlayer");
  const outline = useArticleOutline();
  const hasMusic = !!article.music?.tracks.length;
  const compact = useMediaQuery("(max-width: 374px)") && hasMusic;
  const small = useMediaQuery("(max-width: 419px)");
  const playerOpen = useAppSelector(selectIsMiniPlayerOpen);
  const dispatch = useAppDispatch();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const reduced = useReducedMotionPreference();
  const [menuRef, menu] = useResizeObserver<HTMLDivElement>();
  const surface = useReadingSurface(
    playerOpen,
    reduced,
    outline?.items.length ?? 0,
    menu.height ? menu.height + 73 : 180
  );
  const { tools, host, kind, active, openPanel, closePanel, phase } = surface;
  const jumpTo = useOutlineJump(closePanel);
  const reveal = usePanelReveal(phase);
  const { header, body } = reveal;
  const { isEngaged, report } = useEngagement();
  const { isOpen, progress } = useVisibility({
    actionBarRef: rootRef,
    articleEndRef,
    isEngaged: isEngaged || isRefreshing || !!active || playerOpen,
    isFocusWithin,
  });
  const mode = playerOpen ? "music" : (active ?? "reading");
  const visible = isOpen || mode !== "reading";
  const labels = {
    comments: t("commentPanel"),
    outline: outline?.label ?? t("onThisPage"),
    more: t("moreActionsTitle"),
  };

  useReadingProgress({ enabled: trackProgress, postId: article.id, progress });

  // Music temporarily owns the surface. Keep the original pane, list and draft mounted.
  const previousMode = useRef(mode);
  const returnFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const previous = previousMode.current;
    previousMode.current = mode;
    if (mode === previous) return;
    if (mode === "music") {
      returnFocus.current =
        document.activeElement instanceof HTMLElement &&
        rootRef.current?.contains(document.activeElement)
          ? document.activeElement
          : null;
      return;
    }
    const trigger = tools.current?.querySelector<HTMLElement>(
      `[data-reading-action="${previous}"]`
    );
    const destination =
      previous === "music" && returnFocus.current?.isConnected
        ? returnFocus.current
        : active
          ? closeRef.current
          : trigger;
    destination?.focus({ preventScroll: true });
  }, [mode, active, tools]);

  useLayoutEffect(() => {
    if (!active || playerOpen || isEngaged) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      closePanel();
    }
    function handleOutside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) closePanel();
    }
    window.addEventListener("keydown", handleKey);
    if (active !== "comments") document.addEventListener("pointerdown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [active, playerOpen, isEngaged, closePanel]);

  return (
    <motion.div
      ref={rootRef}
      data-reading-surface={mode}
      className={bar.base({
        className:
          "bottom-[max(1.5rem,env(safe-area-inset-bottom))] mx-auto w-fit max-w-[calc(100vw-1rem)]",
      })}
      style={{ marginBottom: surface.bottom }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 12 }}
      transition={{ duration: reduced ? 0 : 0.16, ease: "easeOut" }}
      inert={!visible}
      aria-hidden={!visible}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsFocusWithin(false);
      }}
      onFocus={() => setIsFocusWithin(true)}
    >
      <motion.div data-reading-shell="" className={shell} style={surface.surface}>
        <motion.div
          ref={tools}
          className="absolute bottom-0 left-1/2 w-max -translate-x-1/2 [padding:inherit]"
          style={surface.toolStyle}
          inert={mode !== "reading"}
          aria-hidden={mode !== "reading"}
        >
          <Toolbar
            aria-label={t("controls")}
            className="gap-0 min-[375px]:gap-0.5 min-[420px]:gap-1 sm:gap-2"
          >
            <BackAction />
            <Separator orientation="vertical" />
            {outline && (
              <PanelAction
                kind="outline"
                lifted={kind === "outline"}
                label={outline.label}
                onPress={() => openPanel("outline")}
              />
            )}
            {hasMusic && (
              <PanelAction
                kind="music"
                label={music("open")}
                onPress={() => dispatch(setMiniPlayerOpen(true))}
              />
            )}
            <LikeAction
              article={article}
              report={report}
              compact={small && (hasMusic || !!outline)}
            />
            <ShareAction article={article} report={report} />
            {!compact && <LibraryAction />}
            <PanelAction
              kind="comments"
              lifted={kind === "comments"}
              label={t("openComments")}
              onPress={() => openPanel("comments")}
            />
            <PanelAction
              kind="more"
              lifted={kind === "more"}
              label={t("moreActions")}
              onPress={() => openPanel("more")}
            />
            <Separator orientation="vertical" />
            <ProgressAction progress={progress} />
          </Toolbar>
        </motion.div>

        {kind && (
          <motion.div
            className="@container/reading absolute inset-y-0 left-1/2 flex -translate-x-1/2 flex-col"
            style={surface.panelStyle}
            inert={mode !== kind}
            aria-hidden={mode !== kind}
            role={kind === "comments" ? "region" : "dialog"}
            aria-label={labels[kind]}
          >
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-1/2 -mt-2 -ml-2"
              style={surface.markerStyle}
            >
              <Icon ssr icon={actionIcons[kind]} className="size-4" />
            </motion.span>
            <PanelHandle
              ref={kind === "more" ? undefined : closeRef}
              dismissLabel={
                kind === "comments"
                  ? t("closeComments")
                  : kind === "outline"
                    ? t("close")
                    : undefined
              }
              opacity={header.opacity}
              amount={surface.amount}
              getRange={surface.dragRange}
              settle={surface.settle}
              onDismiss={closePanel}
            />
            {kind === "more" && (
              <motion.div style={header} className="absolute top-[33px] right-4 z-10">
                <CloseButton ref={closeRef} aria-label={music("dismiss")} onPress={closePanel} />
              </motion.div>
            )}
            {kind === "comments" ? (
              <CommentPanel postId={article.id} reveal={reveal} />
            ) : kind === "outline" ? (
              <OutlinePanel progress={progress} onJump={jumpTo} reveal={reveal} />
            ) : (
              <>
                <motion.div style={header} className="flex h-11 shrink-0 items-start pr-14 pl-11">
                  <Typography type="h4" weight="semibold">
                    {labels.more}
                  </Typography>
                </motion.div>
                <motion.div
                  style={body}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
                >
                  <div ref={menuRef}>
                    <CollectionMenu
                      compact={compact}
                      wrapCode={wrapCode}
                      onWrapCodeChange={onWrapCodeChange}
                      article={article}
                      isRefreshing={isRefreshing}
                      report={report}
                    />
                  </div>
                </motion.div>
              </>
            )}
          </motion.div>
        )}
        <div ref={host} className={audioScope} inert={!playerOpen} aria-hidden={!playerOpen} />
      </motion.div>
    </motion.div>
  );
}
