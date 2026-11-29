import { Fragment, type CSSProperties, type ReactNode } from "react";
import { CodeLineNumbers, getCodeLineCount } from "./code-line-numbers";
import { splitMorphTokens } from "./code-morph-tokens";
import { CodeOverflow } from "./code-overflow";
import {
  CODE_PRESENTATION_DEFAULTS,
  CODE_SOURCE_GEOMETRY,
  CODE_SYNTAX_COLOR,
  CODE_TEXT_CLASSES,
  codeFocusRanges,
  type CodePresentation,
} from "./code-presentation";
import type { HighlightedLines } from "./highlight-code";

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
}: {
  code: string;
  tokens: HighlightedLines;
  morph?: boolean;
  highlight?: string;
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
  const lexemes = morph ? splitMorphTokens(code) : null;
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
  if (!active.length) return <>{renderRange(0, code.length)}</>;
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
    lines.push(
      <span
        key={index}
        data-code-line=""
        data-code-line-focused={focused}
        className={focused ? undefined : "opacity-65 forced-colors:opacity-100"}
      >
        {renderRange(start, offset)}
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
      className="pointer-events-none absolute inset-x-0 rounded-sm border-s-2 border-[var(--code-accent,var(--accent))] bg-[color-mix(in_srgb,var(--code-accent,var(--accent))_13%,transparent)] transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0"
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
}) {
  const count = getCodeLineCount(code);
  return (
    <CodeOverflow
      count={count}
      maxHeight={presentation.maxHeight}
      lineHeight={presentation.lineHeight}
      stableHeight={stableHeight}
      duration={presentation.duration}
      allowExpand={allowExpand}
    >
      <div
        className={`relative isolate flex min-w-0 text-left ${CODE_TEXT_CLASSES}`}
        dir="ltr"
        style={{ minHeight }}
      >
        {presentation.focus && <CodeFocusBands highlight={highlight} count={count} />}
        {showLineNumbers && (
          <div className="relative shrink-0 pe-4">
            <CodeLineNumbers count={count} />
          </div>
        )}
        <pre
          data-code-source=""
          className={`relative flex-1 ${CODE_SOURCE_GEOMETRY} ${CODE_TEXT_CLASSES} [[data-code-overflow=true]_&]:[mask-image:linear-gradient(to_right,black_calc(100%_-_16px),transparent)]`}
        >
          <code data-snippet-source="">
            <CodeTokens
              code={code}
              tokens={tokens}
              morph={morph}
              highlight={presentation.focus ? highlight : undefined}
            />
          </code>
        </pre>
      </div>
    </CodeOverflow>
  );
}
