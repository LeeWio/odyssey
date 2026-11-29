"use client";

import { ChevronDown } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { transitionCodeHeight } from "./code-transition";

/** The gutter and source share one vertical viewport; source keeps its own horizontal scroll. */
export function CodeOverflow({
  count,
  maxHeight = 384,
  lineHeight = 24,
  stableHeight = false,
  allowExpand = true,
  duration = 260,
  children,
}: {
  count: number;
  maxHeight?: number;
  lineHeight?: number;
  stableHeight?: boolean;
  allowExpand?: boolean;
  duration?: number;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const t = useTranslations("CodeBlock");
  const viewportId = useId();
  const long = count * lineHeight > maxHeight;
  const collapsed = long && (!allowExpand || !expanded);
  const previewHeight =
    allowExpand && !stableHeight ? Math.min(maxHeight, lineHeight * 6) : maxHeight;
  const root = useRef<HTMLDivElement>(null);
  const previousHeight = useRef<number | null>(null);
  const reduced = useReducedMotionPreference();

  useLayoutEffect(() => {
    const from = previousHeight.current;
    previousHeight.current = null;
    if (from !== null && root.current && !reduced) {
      return transitionCodeHeight(root.current, from, Math.min(duration, 300));
    }
  }, [collapsed, duration, reduced]);

  return (
    <div ref={root} className="relative min-w-0">
      <div
        id={viewportId}
        data-code-scroll=""
        tabIndex={collapsed && !allowExpand ? 0 : undefined}
        aria-label={collapsed && !allowExpand ? t("source") : undefined}
        role={collapsed && !allowExpand ? "region" : undefined}
        className={collapsed ? "overflow-y-auto overscroll-contain" : undefined}
        style={collapsed ? { maxHeight: previewHeight } : undefined}
      >
        {children}
      </div>
      {allowExpand && long && (
        <div contentEditable={false}>
          <div
            aria-hidden="true"
            data-code-fold-gradient=""
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-[var(--code-surface,var(--code-panel))] transition-opacity duration-200 motion-reduce:transition-none ${collapsed ? "opacity-100" : "opacity-0"}`}
          />
          <div
            className={
              collapsed
                ? "absolute inset-x-0 bottom-2.5 grid place-items-center"
                : "mt-2 grid place-items-center"
            }
          >
            <Button
              variant="secondary"
              size="sm"
              aria-label={t(collapsed ? "expandCode" : "collapseCode")}
              aria-expanded={!collapsed}
              aria-controls={viewportId}
              onPress={() => {
                previousHeight.current = root.current?.getBoundingClientRect().height ?? null;
                setExpanded(collapsed);
              }}
            >
              {t(collapsed ? "viewCode" : "collapseCode")}
              <ChevronDown
                aria-hidden="true"
                className={`transition-transform duration-200 motion-reduce:transition-none ${collapsed ? "" : "rotate-180"}`}
              />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
