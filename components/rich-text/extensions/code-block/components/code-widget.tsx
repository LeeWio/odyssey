"use client";

import { Widget } from "@heroui-pro/react";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import type { CodeBlockChrome } from "../utils/code-block-chrome";
import type { CodeBlockFrame } from "../utils/code-block-frame";
import {
  CODE_PRESENTATION_DEFAULTS,
  codePresentationStyle,
  type CodePresentation,
} from "../utils/code-presentation";
import { CodeSnippetSegment } from "./code-snippet-segment";
import { CopyCodeButton } from "./copy-code-button";
import { getSnippetLabel, type CodeSnippetLabel } from "../utils/code-snippets";

type CodeWidgetProps = {
  chrome: CodeBlockChrome;
  frame: CodeBlockFrame;
  snippets: readonly (CodeSnippetLabel & { fileName?: string })[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  copyText: string;
  children: ReactNode;
  playback?: ReactNode;
  presentation?: CodePresentation;
};

export function CodeWidget({
  chrome,
  frame,
  snippets,
  selectedIndex,
  onSelect,
  copyText,
  children,
  playback,
  presentation = CODE_PRESENTATION_DEFAULTS,
}: CodeWidgetProps) {
  const t = useTranslations("CodeBlock");
  const panelId = useId();
  const selected = snippets[selectedIndex]!;
  const selectedLabel = getSnippetLabel(selected, t("untitled"));
  const controlRow =
    playback || presentation.copyable ? (
      <div className="flex shrink-0 items-center gap-0.5">
        {playback}
        {presentation.copyable && <CopyCodeButton copyText={copyText} />}
      </div>
    ) : null;
  const selector = (
    <CodeSnippetSegment
      snippets={snippets}
      selectedIndex={selectedIndex}
      onSelect={onSelect}
      panelId={panelId}
    />
  );
  return (
    <Widget
      data-code-widget=""
      data-code-chrome={chrome}
      data-code-frame={frame}
      data-code-theme={presentation.theme}
      data-code-long-lines={presentation.longLines}
      style={codePresentationStyle(presentation)}
      className="relative w-full min-w-0 text-(--code-ink) [--accent-soft-foreground:var(--code-ink)] [--code-ink:var(--foreground)] [--code-panel:var(--surface)] [--default-foreground:var(--code-ink)] data-[code-theme=dark]:[--code-ink:#e5e9f2] data-[code-theme=dark]:[--code-panel:#191d26] data-[code-theme=dark]:[--default-hover:#3d4353] data-[code-theme=dark]:[--default:#343947] data-[code-theme=dark]:[--muted:#b0b8c7] data-[code-theme=dark]:[--surface-secondary:#232732] data-[code-theme=light]:[--code-ink:#252c3a] data-[code-theme=light]:[--code-panel:#f6f8fc] data-[code-theme=light]:[--default-hover:#e8edf5] data-[code-theme=light]:[--default:white] data-[code-theme=light]:[--muted:#5d6677] data-[code-theme=light]:[--surface-secondary:#e8edf5]"
    >
      {chrome === "segment" && (
        <Widget.Header contentEditable={false} className="min-w-0">
          {selector}
          {controlRow}
        </Widget.Header>
      )}
      {chrome === "windows" && (
        <Widget.Header contentEditable={false} className="min-w-0">
          <div className="grid w-full grid-cols-[minmax(4.5rem,1fr)_minmax(0,2fr)_minmax(4.5rem,1fr)] items-center gap-2">
            <span aria-hidden="true" className="flex gap-1.5">
              {["bg-danger", "bg-warning", "bg-success"].map((color) => (
                <span
                  key={color}
                  className={`size-2 shrink-0 rounded-full ${presentation.dots === "color" ? color : "bg-current/28"}`}
                />
              ))}
            </span>
            <Widget.Title className="truncate text-center text-(--code-ink)">
              {selected.fileName || selectedLabel}
            </Widget.Title>
            <div className="justify-self-end">{controlRow}</div>
          </div>
        </Widget.Header>
      )}
      <Widget.Content
        id={panelId}
        role="region"
        aria-label={selectedLabel}
        // Solid joins the panel to the shell. Inset uses Widget.Content's default spacing and corners.
        className={`min-w-0 bg-[var(--code-surface,var(--code-panel))] text-[var(--code-foreground,var(--code-ink))] ${frame === "solid" ? "m-0! rounded-none shadow-none" : ""}`}
      >
        {children}
      </Widget.Content>
    </Widget>
  );
}
