"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import { parseJSONContent } from "./utils/document-normalizer";
import { compareBlocks, createTextDiff } from "./utils/text-diff";

export function DraftBlockChanges({ original, revised }: { original: unknown; revised: unknown }) {
  const t = useTranslations("EditorDraft.draftChanges");
  const changes = useMemo(() => {
    const a = parseJSONContent(original),
      b = parseJSONContent(revised);
    return a && b ? compareBlocks(a, b) : [];
  }, [original, revised]);
  if (!changes.length) return null;
  return (
    <ul className="grid max-h-40 gap-1 overflow-y-auto text-sm wrap-anywhere">
      {changes.map(({ kind, label, from, to }) => (
        <li key={kind + to}>
          <span className="text-muted">
            {kind === "moved" ? t("moved", { from, to }) : t("formatted", { n: to })}
          </span>{" "}
          · {label}
        </li>
      ))}
    </ul>
  );
}

export function DraftInlineDiff({ original, revised }: { original: string; revised: string }) {
  const parts = useMemo(() => createTextDiff(original, revised), [original, revised]);

  return (
    <p className="text-foreground text-sm leading-6 wrap-anywhere whitespace-pre-wrap">
      {parts.map((part, index) => {
        if (part.kind === "insert") {
          return (
            <ins
              className="bg-success-soft text-success-foreground rounded-sm px-0.5 no-underline"
              key={`${part.kind}-${index}`}
            >
              {part.text}
            </ins>
          );
        }
        if (part.kind === "delete") {
          return (
            <del
              className="bg-danger-soft text-danger-foreground rounded-sm px-0.5"
              key={`${part.kind}-${index}`}
            >
              {part.text}
            </del>
          );
        }
        return <span key={`${part.kind}-${index}`}>{part.text}</span>;
      })}
    </p>
  );
}
