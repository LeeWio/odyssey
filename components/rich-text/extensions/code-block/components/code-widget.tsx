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
  // A saved code theme belongs to the source, never to the widget controls.
  const panel = (
    <div
      data-code-panel=""
      id={panelId}
      role="region"
      aria-label={selectedLabel}
      style={codePresentationStyle(presentation)}
      className={frame === "solid" ? "min-w-0 overflow-hidden p-4" : "min-w-0"}
    >
      {children}
    </div>
  );
  return (
    <Widget
      data-code-widget=""
      data-code-chrome={chrome}
      data-code-frame={frame}
      data-code-theme={presentation.theme}
      data-code-long-lines={presentation.longLines}
      className="relative w-full min-w-0"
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
            <Widget.Title className="truncate text-center">
              {selected.fileName || selectedLabel}
            </Widget.Title>
            <div className="justify-self-end">{controlRow}</div>
          </div>
        </Widget.Header>
      )}
      {frame === "solid" ? panel : <Widget.Content className="min-w-0">{panel}</Widget.Content>}
    </Widget>
  );
}
