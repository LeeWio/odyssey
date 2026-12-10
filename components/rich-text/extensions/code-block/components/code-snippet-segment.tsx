"use client";

import { Segment } from "@heroui-pro/react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef } from "react";
import { useIsSSR } from "react-aria/SSRProvider";
import { getSnippetLabel, type CodeSnippetLabel } from "../utils/code-snippets";

export function CodeSnippetSegment({
  snippets,
  selectedIndex,
  onSelect,
  panelId,
}: {
  snippets: readonly CodeSnippetLabel[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  panelId?: string;
}) {
  const t = useTranslations("CodeBlock");
  const segmentScrollRef = useRef<HTMLDivElement>(null);
  const isSSR = useIsSSR();
  const count = snippets.length;
  const currentLabel = getSnippetLabel(snippets[selectedIndex]!, t("untitled"));

  useLayoutEffect(() => {
    const scroll = segmentScrollRef.current;
    if (!scroll || scroll.scrollWidth <= scroll.clientWidth) return;

    const selected = scroll.querySelector('[data-selected="true"]');
    if (!selected) return;

    const viewport = scroll.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    const rightOverflow = item.right - viewport.right;
    const leftOverflow = item.left - viewport.left;
    if (rightOverflow > 0) scroll.scrollLeft += rightOverflow;
    if (leftOverflow < 0) scroll.scrollLeft += leftOverflow;
  }, [count, currentLabel, selectedIndex]);

  return (
    <div ref={segmentScrollRef} className="min-w-0 scrollbar-none overflow-x-auto">
      <Segment
        aria-label={t("snippets")}
        size="sm"
        selectedKey={snippets[selectedIndex]?.id ?? selectedIndex}
        onSelectionChange={(key) => {
          const index = snippets.findIndex((snippet, index) => (snippet.id ?? index) === key);
          if (index >= 0) onSelect(index);
        }}
      >
        {snippets.map((snippet, index) => {
          const label = getSnippetLabel(snippet, t("untitled"));
          return (
            <Segment.Item
              id={snippet.id ?? index}
              key={snippet.id ?? index}
              aria-controls={panelId}
              isDisabled={isSSR && index !== selectedIndex}
            >
              <bdi className="max-w-48 truncate" title={label}>
                {label}
              </bdi>
            </Segment.Item>
          );
        })}
      </Segment>
    </div>
  );
}
