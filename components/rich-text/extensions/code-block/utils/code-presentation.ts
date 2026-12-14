import type { CSSProperties } from "react";

export const CODE_PRESENTATION_DEFAULTS = {
  morph: true,
  autoplay: false,
  loop: true,
  pauseOnHover: true,
  focus: true,
  copyable: true,
  duration: 260,
  interval: 4200,
  defaultStep: 0,
  dots: "mono" as "mono" | "color",
  theme: "auto" as "auto" | "light" | "dark",
  height: "stable" as "stable" | "adaptive",
  longLines: "scroll" as "scroll" | "fade",
  fontSize: 14,
  lineHeight: 24,
  maxHeight: 384,
  accent: "",
  surface: "",
  foreground: "",
};

export type CodePresentation = typeof CODE_PRESENTATION_DEFAULTS;
export const CODE_NUMBER_LIMITS = {
  duration: [100, 1000],
  interval: [1500, 20000],
  defaultStep: [0, 999],
  fontSize: [12, 20],
  lineHeight: [18, 36],
  maxHeight: [168, 720],
} as const;

export function readCodePresentation(input: unknown): CodePresentation {
  const value = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const settings = { ...CODE_PRESENTATION_DEFAULTS };
  for (const key of ["morph", "autoplay", "loop", "pauseOnHover", "focus", "copyable"] as const) {
    if (typeof value[key] === "boolean") settings[key] = value[key];
  }
  for (const key of Object.keys(CODE_NUMBER_LIMITS) as (keyof typeof CODE_NUMBER_LIMITS)[]) {
    const number = value[key];
    const [min, max] = CODE_NUMBER_LIMITS[key];
    if (typeof number === "number" && Number.isFinite(number)) {
      settings[key] = Math.min(max, Math.max(min, Math.round(number)));
    }
  }
  settings.lineHeight = Math.max(settings.fontSize + 4, settings.lineHeight);
  if (value.theme === "light" || value.theme === "dark") settings.theme = value.theme;
  if (value.dots === "color") settings.dots = value.dots;
  if (value.height === "adaptive") settings.height = value.height;
  if (value.longLines === "fade") settings.longLines = value.longLines;
  for (const key of ["accent", "surface", "foreground"] as const) {
    const color = value[key];
    if (typeof color === "string" && /^#[\da-f]{6}$/i.test(color)) settings[key] = color;
  }
  return settings;
}

export function compactCodePresentation(input: unknown): Partial<CodePresentation> | null {
  const settings = readCodePresentation(input);
  const overrides = Object.fromEntries(
    Object.entries(settings).filter(
      ([key, value]) => value !== CODE_PRESENTATION_DEFAULTS[key as keyof CodePresentation]
    )
  );
  return Object.keys(overrides).length ? overrides : null;
}

export function parseCodePresentation(value: string | null) {
  if (!value || value.length > 1500) return null;
  try {
    return compactCodePresentation(JSON.parse(value));
  } catch {
    return null;
  }
}

export function codePresentationStyle(settings: CodePresentation): CSSProperties {
  const palette = {
    auto: { backgroundColor: "var(--surface)", color: "var(--foreground)" },
    light: { backgroundColor: "#f6f8fc", color: "#252c3a" },
    dark: { backgroundColor: "#191d26", color: "#e5e9f2" },
  }[settings.theme];
  return {
    "--code-size": `${settings.fontSize}px`,
    "--code-line": `${settings.lineHeight}px`,
    "--code-max-height": `${settings.maxHeight}px`,
    "--code-accent": settings.accent || undefined,
    "--code-surface": settings.surface || palette.backgroundColor,
    backgroundColor: "var(--code-surface)",
    color: settings.foreground || palette.color,
  } as CSSProperties;
}

export const CODE_TEXT_CLASSES =
  "font-mono text-[length:var(--code-size,14px)] leading-[var(--code-line,24px)] tracking-normal [font-variant-ligatures:none]";
export const CODE_SOURCE_GEOMETRY =
  "scrollbar-none m-0! min-w-0 min-h-[1lh] overflow-x-auto rounded-none! bg-transparent! p-0! whitespace-pre! text-inherit! [overflow-wrap:normal] [tab-size:2]";
export const CODE_SYNTAX_COLOR =
  "text-(--syntax-light) dark:text-(--syntax-dark) [[data-code-theme=light]_&]:text-(--syntax-light)! [[data-code-theme=dark]_&]:text-(--syntax-dark)!";

const MAX_CODE_FOCUS_LENGTH = 6_000;

export function readCodeFocus(value: unknown): string {
  if (typeof value !== "string" || value.length > MAX_CODE_FOCUS_LENGTH) return "";
  const ranges = value.trim().split(/\s*,\s*/);
  const normalized = ranges.map((range) => range.replace(/\s/g, ""));
  return normalized.every((range) => {
    if (!/^[1-9]\d{0,5}(?:-[1-9]\d{0,5})?$/.test(range)) return false;
    const [start, end = start] = range.split("-").map(Number);
    return start! <= end!;
  })
    ? normalized.join(", ")
    : "";
}

export function selectedCodeLines(code: string, start: number, end: number) {
  const first = code.slice(0, start).split(/\r\n|\r|\n/).length;
  const last = (
    start === end ? code.slice(0, end) : code.slice(0, end).replace(/(?:\r\n|\r|\n)$/, "")
  ).split(/\r\n|\r|\n/).length;
  return { from: first - 1, count: Math.max(1, last - first + 1) };
}

export function toggleCodeFocus(
  value: string,
  lineCount: number,
  range: { from: number; count: number }
) {
  const focused = codeFocusRanges(value, lineCount);
  const end = range.from + range.count;
  const remove = focused.some(({ from, count }) => from <= range.from && from + count >= end);
  const result = remove
    ? focused.flatMap(({ from, count }) => {
        const to = from + count;
        if (to <= range.from || from >= end) return [{ from, count }];
        const pieces = [];
        if (from < range.from) pieces.push({ from, count: range.from - from });
        if (to > end) pieces.push({ from: end, count: to - end });
        return pieces;
      })
    : [...focused, range];
  const serialize = ({ from, count }: { from: number; count: number }) =>
    count === 1 ? String(from + 1) : `${from + 1}-${from + count}`;
  const serialized = result.map(serialize).join(", ");
  return serialized.length > MAX_CODE_FOCUS_LENGTH
    ? value
    : codeFocusRanges(serialized, lineCount).map(serialize).join(", ");
}

export function codeFocusRanges(value: string, lineCount: number) {
  const ranges = readCodeFocus(value)
    .split(", ")
    .flatMap((range) => {
      if (!range) return [];
      const [start, end = start] = range.split("-").map(Number);
      return start! <= lineCount ? [{ from: start! - 1, to: Math.min(end!, lineCount) }] : [];
    })
    .sort((a, b) => a.from - b.from);
  const merged: typeof ranges = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else merged.push(range);
  }
  return merged.map(({ from, to }) => ({ from, count: to - from }));
}
