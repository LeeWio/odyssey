import { notesKey } from "./extensions/writing/personal-notes";
import { useState } from "react";
import { Button, Disclosure } from "@heroui/react";
import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { getNodeMediaIssues, type MediaValidationIssue } from "./utils/document-normalizer";
import { typographyChanges } from "./extensions/writing/utils/text";

type Issue = {
  pos: number;
  end?: number;
  media?: MediaValidationIssue["code"];
  hint?: "anchor" | "level" | "polish" | "empty" | "note";
  label: string;
};

export function checkDocument(doc: Node) {
  const issues: Issue[] = [];
  const anchors = new Set<string>();
  let previous = 0;
  doc.descendants((node) => {
    if (node.type.name === "heading") anchors.add(node.attrs.id);
    for (const mark of node.marks) if (mark.attrs.noteAnchor) anchors.add(mark.attrs.noteAnchor);
  });
  doc.descendants((node, pos) => {
    const label = node.textContent.slice(0, 45);
    for (const issue of getNodeMediaIssues({ type: node.type.name, attrs: node.attrs })) {
      issues.push({
        pos,
        media: issue.code,
        label: String(
          node.attrs.alt || node.attrs.fileName || node.attrs.src || node.type.name
        ).slice(0, 60),
      });
    }
    if (node.type.name === "heading") {
      if (previous && node.attrs.level > previous + 1)
        issues.push({ pos: pos + 1, hint: "level", label });
      previous = node.attrs.level;
    }
    if (
      ["details", "codeBlock", "codeSnippet"].includes(node.type.name) &&
      !node.textContent.trim()
    ) {
      issues.push({ pos: pos + 1, hint: "empty", label: node.type.name });
    }
    for (const mark of node.marks) {
      const href = mark.attrs.href;
      if (
        mark.type.name === "link" &&
        typeof href === "string" &&
        href.startsWith("#") &&
        !anchors.has(href.slice(1))
      ) {
        issues.push({ pos, end: pos + node.nodeSize, hint: "anchor", label });
      }
    }
  });
  for (const change of typographyChanges(doc)) {
    issues.push({
      pos: change.from,
      end: change.from + change.before.length,
      hint: "polish",
      label: change.before.slice(0, 45),
    });
  }
  return issues.sort(
    (a, b) => Number(Boolean(b.media)) - Number(Boolean(a.media)) || a.pos - b.pos
  );
}

export function PublicationChecks({ editor, back }: { editor: Editor; back: () => void }) {
  const t = useTranslations("EditorDraft");
  const [open, setOpen] = useState(false);
  const doc = editor.state.doc;
  const issues = useMemo(
    () => [
      ...checkDocument(doc),
      ...(notesKey.getState(editor.state) ?? [])
        .filter((n) => !n.done && n.from > 0)
        .map((n): Issue => ({ hint: "note", pos: n.from, end: n.to, label: n.text })),
    ],
    [doc, editor]
  );
  if (!issues.length) return null;
  const go = (issue: Issue) => {
    if (editor.isDestroyed || editor.state.doc !== doc) return;
    back();
    requestAnimationFrame(() => {
      if (editor.isDestroyed || editor.state.doc !== doc) return;
      const chain = editor.chain();
      if (issue.media) chain.setNodeSelection(issue.pos);
      else chain.setTextSelection({ from: issue.pos, to: issue.end ?? issue.pos });
      chain.focus().scrollIntoView().run();
    });
  };
  return (
    <Disclosure isExpanded={open} onExpandedChange={setOpen}>
      <Disclosure.Heading>
        <Disclosure.Trigger className="flex w-full justify-between">
          {t("checks", { count: issues.length })}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        {open && (
          <ol className="flex max-h-[32dvh] flex-col gap-3 overflow-auto overscroll-contain py-2">
            {issues.map((issue, i) => (
              <li key={i} className="flex items-center gap-2">
                <div className="min-w-0 flex-1 text-sm">
                  <p>{issue.media ? t("mediaIssues." + issue.media) : t("issues." + issue.hint)}</p>
                  <p className="text-muted truncate text-xs">
                    {t(issue.media ? "issues.block" : "issues.tip")} · {issue.label}
                  </p>
                </div>
                <Button size="sm" variant="tertiary" onPress={() => go(issue)}>
                  {t("goToIssue", { n: i + 1 })}
                </Button>
              </li>
            ))}
          </ol>
        )}
      </Disclosure.Content>
    </Disclosure>
  );
}
