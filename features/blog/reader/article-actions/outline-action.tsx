"use client";

import { Button, Disclosure, ProgressBar, ScrollShadow, Typography } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useScrollIntoView } from "@mantine/hooks";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import type { usePanelReveal } from "./use-reading-surface";

import {
  announceReadingJump,
  ARTICLE_OUTLINE_TOP_OFFSET,
  readingScrollOffset,
} from "@/lib/reading-scroll";
import {
  type ArticleHeading,
  currentHeadingId,
  headingElement,
  useArticleOutline,
  writeHeadingHash,
} from "@/features/blog/reader/article/article-outline";
import { cn } from "@/lib/utils";

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

// The scroll lasts longer than the panel exit, so the reader owns it.
export function useOutlineJump(onClose: () => void) {
  const { scrollIntoView, targetRef } = useScrollIntoView<HTMLElement>({
    duration: 700,
    easing: easeOutCubic,
    offset: ARTICLE_OUTLINE_TOP_OFFSET,
  });

  return (item: ArticleHeading) => {
    const heading = headingElement(item);
    if (!heading) return;
    writeHeadingHash(item);
    const headingTop = heading.getBoundingClientRect().top + readingScrollOffset();
    announceReadingJump(headingTop - ARTICLE_OUTLINE_TOP_OFFSET);
    const anchor = document.createElement("div");
    anchor.style.position = "absolute";
    anchor.style.top = `${headingTop}px`;
    document.body.append(anchor);
    targetRef.current = anchor;
    scrollIntoView({ alignment: "start" });
    anchor.remove();
    onClose();
  };
}

interface Chapter {
  heading: ArticleHeading;
  sections: ArticleHeading[];
}

function groupChapters(items: readonly ArticleHeading[]) {
  const chapters: Chapter[] = [];
  const root = Math.min(...items.map((item) => item.level));
  for (const item of items) {
    const chapter = chapters.at(-1);
    if (!chapter || item.level === root) chapters.push({ heading: item, sections: [] });
    else chapter.sections.push(item);
  }
  return chapters;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function ChapterRow({
  chapter: { heading, sections },
  index,
  activeId,
  expanded,
  reduced,
  onPreview,
  onJump,
}: {
  chapter: Chapter;
  index: number;
  activeId?: string;
  expanded: boolean;
  reduced: boolean;
  onPreview: (id: string | null) => void;
  onJump: (item: ArticleHeading) => void;
}) {
  const t = useTranslations("Article");
  const current = !!activeId;
  const title = (
    <Button
      fullWidth
      variant="ghost"
      className="h-auto min-h-10 min-w-0 flex-1 justify-start"
      aria-current={activeId === heading.id ? "location" : undefined}
      onPress={() => onJump(heading)}
    >
      <span
        className={cn(
          "flex min-w-0 items-center gap-3 transition-colors motion-reduce:transition-none",
          current ? "text-accent" : "text-foreground/75"
        )}
      >
        <span
          aria-hidden="true"
          className={cn("font-mono text-xs tabular-nums", !current && "text-muted")}
        >
          {pad(index + 1)}
        </span>
        <span className="line-clamp-2 text-left text-[15px] leading-5 wrap-anywhere whitespace-normal">
          {heading.textContent}
        </span>
      </span>
    </Button>
  );
  if (!sections.length) return <div className="flex">{title}</div>;
  return (
    <Disclosure
      aria-label={heading.textContent}
      isExpanded={expanded}
      onExpandedChange={(open) => onPreview(open ? heading.id : null)}
    >
      <div className="flex items-center">
        {title}
        <Disclosure.Heading>
          <Button
            slot="trigger"
            isIconOnly
            variant="ghost"
            aria-label={t("toggleSubsections", { title: heading.textContent })}
          >
            <span className={current ? "text-accent" : "text-muted"}>
              <Disclosure.Indicator />
            </span>
          </Button>
        </Disclosure.Heading>
      </div>
      <Disclosure.Content>
        <div className="relative ms-6 ps-3">
          <span aria-hidden="true" className="bg-separator absolute inset-y-2 start-0 w-px" />
          {sections.map((item) => {
            const selected = item.id === activeId;
            return (
              <div key={item.id} className="relative">
                {selected && (
                  <motion.span
                    aria-hidden="true"
                    layoutId={reduced ? undefined : "section-" + heading.id}
                    transition={{ type: "spring", stiffness: 450, damping: 38 }}
                    className="bg-accent absolute -start-[13px] top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full"
                  />
                )}
                <Button
                  fullWidth
                  variant="ghost"
                  className="h-auto min-h-10 justify-start"
                  aria-current={selected ? "location" : undefined}
                  onPress={() => onJump(item)}
                >
                  <span
                    className={cn(
                      "line-clamp-2 min-w-0 text-left leading-5 font-normal wrap-anywhere whitespace-normal transition-colors motion-reduce:transition-none",
                      selected ? "text-accent" : "text-muted"
                    )}
                    style={{
                      marginInlineStart: Math.max(0, item.level - heading.level - 1) * 12,
                    }}
                  >
                    {item.textContent}
                  </span>
                </Button>
              </div>
            );
          })}
        </div>
      </Disclosure.Content>
    </Disclosure>
  );
}

export function OutlinePanel({
  progress,
  onJump,
  reveal,
}: {
  progress: number;
  onJump: (item: ArticleHeading) => void;
  reveal: ReturnType<typeof usePanelReveal>;
}) {
  const t = useTranslations("Article");
  const outline = useArticleOutline();
  const chapters = useMemo(() => groupChapters(outline?.items ?? []), [outline?.items]);
  const list = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPreference();
  // A manual preview lasts until the reader moves to another heading.
  const [{ activeId, preview }, setPosition] = useState<{
    activeId: string;
    preview?: string | null;
  }>(() => ({ activeId: currentHeadingId(outline?.items ?? []) }));
  const activeChapter = chapters.find(
    ({ heading, sections }) =>
      heading.id === activeId || sections.some((item) => item.id === activeId)
  );
  const expandedId = preview === undefined ? activeChapter?.heading.id : preview;

  useLayoutEffect(() => {
    if (!outline) return;
    // Section changes can fall between two whole percentage points on a long article.
    const follow = () => {
      const id = currentHeadingId(outline.items);
      setPosition((previous) => (previous.activeId === id ? previous : { activeId: id }));
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [outline]);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    // The shell and the disclosure both change height. Keep scrolling local to the list.
    const align = () => {
      const target = el.querySelector<HTMLElement>(
        preview === undefined ? '[aria-current="location"]' : '[aria-expanded="true"]'
      );
      if (!target || !el.clientHeight) return;
      const y = target.getBoundingClientRect().top - el.getBoundingClientRect().top;
      const bottom = y + target.offsetHeight + (preview ? 40 : 0);
      if (y < 0 || bottom > el.clientHeight) el.scrollTop += y - el.clientHeight / 3;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(el);
    const panel = el.querySelector('[data-slot="disclosure-content"][data-expanded="true"]');
    if (panel) observer.observe(panel);
    return () => observer.disconnect();
  }, [activeId, preview]);

  if (!outline) return null;

  return (
    <>
      <motion.div style={reveal.header} className="flex h-11 shrink-0 items-start gap-2 pr-5 pl-11">
        <Typography type="h4" weight="semibold">
          {outline.label}
        </Typography>
        <span aria-hidden="true" className="text-muted ms-auto pt-2 font-mono text-xs tabular-nums">
          {pad(outline.items.findIndex((item) => item.id === activeId) + 1)} /{" "}
          {pad(outline.items.length)}
        </span>
      </motion.div>
      <motion.div style={reveal.body} className="min-h-0 flex-1">
        <ScrollShadow
          ref={list}
          data-outline-scroll=""
          className="h-full overscroll-contain px-3 [overflow-anchor:none]"
          hideScrollBar
          size={16}
        >
          <nav aria-label={outline.label}>
            {chapters.map((chapter, index) => (
              <ChapterRow
                key={chapter.heading.id}
                chapter={chapter}
                index={index}
                activeId={chapter === activeChapter ? activeId : undefined}
                expanded={chapter.heading.id === expandedId}
                reduced={reduced}
                onPreview={(preview) => setPosition({ activeId, preview })}
                onJump={onJump}
              />
            ))}
          </nav>
        </ScrollShadow>
      </motion.div>
      <motion.div style={reveal.footer} className="flex shrink-0 items-center gap-3 px-5 py-3">
        <ProgressBar aria-label={t("readingProgress")} className="flex-1" value={progress}>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <span className="text-muted text-xs tabular-nums">{t("percentRead", { progress })}</span>
      </motion.div>
    </>
  );
}
