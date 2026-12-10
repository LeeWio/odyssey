import { Fragment, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CodeLineNumbers, getCodeLineCount } from "./code-line-numbers";
import { splitMorphTokens } from "../utils/code-morph-tokens";
import { CodeOverflow } from "./code-overflow";
import {
  CODE_PRESENTATION_DEFAULTS,
  CODE_SOURCE_GEOMETRY,
  CODE_SYNTAX_COLOR,
  CODE_TEXT_CLASSES,
  codeFocusRanges,
  type CodePresentation,
} from "../utils/code-presentation";
import type { HighlightedLines } from "../highlighting/highlight-code";

const FOCUS_BAND =
  "pointer-events-none absolute inset-x-0 rounded-sm border-s-2 border-[var(--code-accent,var(--accent))] bg-[color-mix(in_srgb,var(--code-accent,var(--accent))_13%,transparent)] transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0";

function renderColor(text: string, style: CSSProperties, key: number) {
  return (
    <span key={key} data-code-token="" className={CODE_SYNTAX_COLOR} style={style}>
      {text}
    </span>
  );
}

export function CodeTokens({
  code,
  tokens,
  morph,
  highlight,
  wrap,
}: {
  code: string;
  tokens: HighlightedLines;
  morph?: boolean;
  highlight?: string;
  wrap?: { lineNumbers: boolean };
}) {
  const colors = (tokens?.flat() ?? []).filter(
    (token) =>
      token.content.length > 0 &&
      code.slice(token.offset, token.offset + token.content.length) === token.content
  );
  let cursor = 0;
  // Both plain and highlighted states keep lexical boundaries stable for DOM measurement.
  const paint = (start: number, end: number) => {
    const nodes: ReactNode[] = [];
    let offset = start;
    while (cursor < colors.length && offset < end) {
      const token = colors[cursor]!;
      const tokenEnd = token.offset + token.content.length;
      if (tokenEnd <= offset) {
        cursor++;
        continue;
      }
      if (token.offset >= end) break;
      if (token.offset > offset) nodes.push(code.slice(offset, token.offset));
      const segmentEnd = Math.min(end, tokenEnd);
      const segmentStart = Math.max(offset, token.offset);
      nodes.push(
        renderColor(
          code.slice(segmentStart, segmentEnd),
          {
            "--syntax-light": token.htmlStyle?.color ?? "currentColor",
            "--syntax-dark": token.htmlStyle?.["--shiki-dark"] ?? "currentColor",
          } as CSSProperties,
          segmentStart
        )
      );
      offset = segmentEnd;
    }
    if (offset < end) nodes.push(code.slice(offset, end));
    return nodes;
  };
  const lexemes = morph && !wrap ? splitMorphTokens(code) : null;
  let wordIndex = 0;
  const renderRange = (start: number, end: number) => {
    let offset = start;
    const nodes: ReactNode[] = [];
    while (lexemes && wordIndex < lexemes.length) {
      const word = lexemes[wordIndex]!;
      if (word.start >= end) break;
      const gap = paint(offset, word.start);
      offset = word.start + word.text.length;
      nodes.push(
        <Fragment key={word.start}>
          {gap}
          <span data-morph-token="" className="inline-block align-baseline">
            {paint(word.start, offset)}
          </span>
        </Fragment>
      );
      wordIndex++;
    }
    nodes.push(...paint(offset, end));
    return nodes;
  };
  const active = codeFocusRanges(highlight ?? "", getCodeLineCount(code));
  if (!active.length && !wrap) return <>{renderRange(0, code.length)}</>;
  const lines: ReactNode[] = [];
  let offset = 0;
  for (const [index, text] of code.split(/(\r\n|\r|\n)/).entries()) {
    const start = offset;
    offset += text.length;
    if (index % 2) {
      lines.push(text);
      continue;
    }
    const line = index / 2;
    const focused = active.some((range) => line >= range.from && line < range.from + range.count);
    const dimmed = active.length > 0 && !focused;
    lines.push(
      <span
        key={index}
        data-code-line=""
        data-code-line-focused={active.length ? focused : undefined}
        className={
          wrap
            ? "relative isolate block min-h-[1lh] ps-(--code-gutter) wrap-anywhere whitespace-pre-wrap"
            : undefined
        }
      >
        {wrap && focused && (
          <span
            data-code-focus-band=""
            aria-hidden="true"
            className={`${FOCUS_BAND} inset-y-0 -z-10`}
          />
        )}
        {wrap?.lineNumbers && (
          <span
            aria-hidden="true"
            data-code-line-number={line + 1}
            className="text-muted absolute start-0 top-0 w-(--code-gutter) pe-4 text-end tabular-nums select-none before:content-[attr(data-code-line-number)]"
          />
        )}
        {dimmed ? (
          <span className="opacity-65 forced-colors:opacity-100">{renderRange(start, offset)}</span>
        ) : (
          renderRange(start, offset)
        )}
      </span>
    );
  }
  return lines;
}

export function CodeFocusBands({ highlight, count }: { highlight?: string; count: number }) {
  return codeFocusRanges(highlight ?? "", count).map(({ from, count }) => (
    <span
      key={from}
      data-code-focus-band=""
      aria-hidden="true"
      className={FOCUS_BAND}
      style={{
        top: `calc(var(--code-line, 24px) * ${from})`,
        height: `calc(var(--code-line, 24px) * ${count})`,
      }}
    />
  ));
}

export function CodePreview({
  code,
  tokens,
  showLineNumbers = true,
  presentation = CODE_PRESENTATION_DEFAULTS,
  highlight,
  morph,
  minHeight,
  stableHeight,
  allowExpand,
  wrap = false,
  horizontalScrollable = false,
}: {
  code: string;
  tokens: HighlightedLines;
  showLineNumbers?: boolean;
  presentation?: CodePresentation;
  highlight?: string;
  morph?: boolean;
  minHeight?: number;
  stableHeight?: boolean;
  allowExpand?: boolean;
  wrap?: boolean;
  horizontalScrollable?: boolean;
}) {
  const t = useTranslations("CodeBlock");
  const count = getCodeLineCount(code);
  return (
    <CodeOverflow
      count={count}
      maxHeight={presentation.maxHeight}
      lineHeight={presentation.lineHeight}
      stableHeight={stableHeight}
      duration={presentation.duration}
      allowExpand={allowExpand}
      measureHeight={wrap}
    >
      <div
        className={`relative isolate flex min-w-0 text-left ${CODE_TEXT_CLASSES}`}
        dir="ltr"
        style={{ minHeight }}
      >
        {presentation.focus && !wrap && <CodeFocusBands highlight={highlight} count={count} />}
        {showLineNumbers && !wrap && (
          <div className="relative shrink-0 pe-4">
            <CodeLineNumbers count={count} />
          </div>
        )}
        <pre
          data-code-source=""
          data-code-wrap={wrap ? "" : undefined}
          tabIndex={horizontalScrollable ? 0 : undefined}
          role={horizontalScrollable ? "region" : undefined}
          aria-label={horizontalScrollable ? t("source") : undefined}
          className={`focus-visible:outline-focus relative flex-1 focus-visible:outline-2 focus-visible:-outline-offset-2 ${CODE_SOURCE_GEOMETRY} ${CODE_TEXT_CLASSES} [[data-code-overflow=true]_&]:[mask-image:linear-gradient(to_right,black_calc(100%_-_16px),transparent)]`}
        >
          <code
            data-snippet-source=""
            // Keep the source's line separators in the DOM while each row lays out independently.
            className={wrap ? "block whitespace-normal" : "block w-max min-w-full"}
            style={
              wrap
                ? ({
                    "--code-gutter": showLineNumbers
                      ? `calc(${String(count).length}ch + 1rem)`
                      : "0px",
                  } as CSSProperties)
                : undefined
            }
          >
            <CodeTokens
              code={code}
              tokens={tokens}
              morph={morph}
              highlight={presentation.focus ? highlight : undefined}
              wrap={wrap ? { lineNumbers: showLineNumbers } : undefined}
            />
          </code>
        </pre>
      </div>
    </CodeOverflow>
  );
}
