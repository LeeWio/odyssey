"use client";
import { normalizeRichTextDocument } from "@/components/rich-text/utils/document-normalizer";

import { Button } from "@heroui/react";
import type { Editor, JSONContent } from "@tiptap/react";
import { useMemo, useRef, useState } from "react";

import { HIGHLIGHTED_CODE_BLOCK } from "@/components/rich-text/code-block/code-block-schema";
import { RichText } from "@/components/rich-text/rich-text";
import { RichTextModalTestClient } from "./rich-text-modal-test-client";
import { RICH_TEXT_DOCUMENT_FIXTURE } from "@/components/rich-text/testing/rich-text-document.fixture";
import { RICH_TEXT_TABLE_FIXTURE } from "@/components/rich-text/testing/rich-text-table.fixture";
import { RICH_TEXT_TYPOGRAPHY_FIXTURE } from "@/components/rich-text/testing/rich-text-typography.fixture";
import { ArticleActionBar } from "@/features/blog/reader/article-actions";
import { ArticleBody } from "@/features/blog/reader/article/article-body";
import { ArticleLayout } from "@/features/blog/reader/article/article-layout";
import { ArticleOutlineProvider } from "@/features/blog/reader/article/article-outline";
import {
  clearRichTextDraft,
  readRichTextDraft,
  saveRichTextDraft,
} from "@/components/rich-text/utils/editor-draft";

const TEST_DRAFT_ID = "browser-smoke";
const SEGMENT_PREVIEW_SNIPPETS = [
  {
    name: "Basic",
    language: "typescript",
    code: 'const greeting = "Hello, World!";\nconsole.log(greeting);',
  },
  {
    name: "example.py",
    language: "python",
    code: [
      'greeting = "Hello, World!"',
      "",
      "def greet(name: str) -> None:",
      "    print(greeting)",
      '    print(f"Welcome, {name}!")',
      "",
      'for name in ("Ada", "Grace", "Linus"):',
      "    greet(name)",
    ].join("\n"),
  },
];
const WINDOW_PREVIEW_SNIPPET = {
  name: "counter.tsx",
  language: "tsx",
  code: [
    'import { useState } from "react";',
    "",
    "export function Counter() {",
    "  const [count, setCount] = useState(0);",
    "",
    "  return <button onClick={() => setCount(count + 1)}>{count}</button>;",
    "}",
  ].join("\n"),
};

const HIGHLIGHTED_CODE_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph" },
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: { snippets: SEGMENT_PREVIEW_SNIPPETS },
    },
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: { frame: "solid", snippets: SEGMENT_PREVIEW_SNIPPETS },
    },
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: { chrome: "windows", snippets: [WINDOW_PREVIEW_SNIPPET] },
    },
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: { chrome: "none", snippets: [WINDOW_PREVIEW_SNIPPET] },
    },
    { type: "paragraph" },
  ],
};

const MORPH_SNIPPETS = [
  {
    name: "Basic",
    fileName: "counter.tsx",
    language: "tsx",
    code: 'import { useState } from "react";\n\nexport function Counter() {\n  const [count, setCount] = useState(0);\n\n  return (\n    <button onClick={() => setCount(count + 1)}>\n      {count} clicks\n    </button>\n  );\n}',
  },
  {
    name: "Props",
    fileName: "counter.tsx",
    language: "tsx",
    highlight: "3-5, 11",
    code: 'import { useState } from "react";\n\ninterface CounterProps {\n  step?: number;\n}\n\nexport function Counter({ step = 1 }: CounterProps) {\n  const [count, setCount] = useState(0);\n\n  return (\n    <button onClick={() => setCount(count + step)}>\n      {count} clicks\n    </button>\n  );\n}',
  },
  {
    name: "Animated",
    fileName: "counter.tsx",
    language: "tsx",
    highlight: "2, 12-14",
    code: 'import { useState } from "react";\nimport { motion } from "motion/react";\n\ninterface CounterProps {\n  step?: number;\n}\n\nexport function Counter({ step = 1 }: CounterProps) {\n  const [count, setCount] = useState(0);\n\n  return (\n    <motion.button whileTap={{ scale: 0.96 }} onClick={() => setCount(count + step)}>\n      {count} clicks\n    </motion.button>\n  );\n}',
  },
];
const CODE_MORPH_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph" },
    ...(
      [
        ["segment", "inset"],
        ["windows", "solid"],
        ["none", "inset"],
        ["windows", "inset"],
      ] as const
    ).map(([chrome, frame], index) => ({
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: {
        chrome,
        frame,
        presentation: { theme: "dark", ...(index === 1 && { defaultStep: 1 }) },
        snippets: index >= 2 ? MORPH_SNIPPETS.slice(0, 1) : MORPH_SNIPPETS,
      },
    })),
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: {
        chrome: "segment",
        frame: "inset",
        presentation: { theme: "light" },
        snippets: [
          {
            name: "routes.ts",
            language: "typescript",
            code: [
              "type Route = { path: string; title: string };",
              "",
              "const routes: Route[] = [",
              ...[
                "Home",
                "Journal",
                "Library",
                "Projects",
                "About",
                "Archive",
                "Terms",
                "Privacy",
                "Contact",
                "Help",
                "Search",
                "Settings",
              ].map((title) => `  { path: "/${title.toLowerCase()}", title: "${title}" },`),
              "];",
              "",
              "export function findRoute(path: string) {",
              "  return routes.find((route) => route.path === path);",
              "}",
            ].join("\n"),
          },
        ],
      },
    },
    { type: "paragraph" },
  ],
};

const OUTLINE_DOCUMENT: JSONContent = {
  type: "doc",
  content: Array.from({ length: 6 }, (_, section) => [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: `Section ${section + 1}` }],
    },
    ...Array.from({ length: 20 }, () => ({
      type: "paragraph",
      content: [{ type: "text", text: "Article content keeps the reading rail in view." }],
    })),
  ]).flat(),
};

export default function RichTextTestClient({
  table = false,
  multiple = false,
  typography = false,
  outline = false,
  modal = false,
  highlightedCode = false,
  codeMorph = false,
  postId,
}: {
  table?: boolean;
  multiple?: boolean;
  typography?: boolean;
  outline?: boolean;
  modal?: boolean;
  highlightedCode?: boolean;
  codeMorph?: boolean;
  postId?: string;
}) {
  const draftId = table
    ? "browser-table"
    : codeMorph
      ? "code-morph-preview"
      : highlightedCode
        ? "highlighted-code-preview"
        : TEST_DRAFT_ID;
  const initialContent = useMemo<JSONContent>(
    () =>
      typography
        ? RICH_TEXT_TYPOGRAPHY_FIXTURE
        : (readRichTextDraft(draftId)?.content ??
          (table
            ? RICH_TEXT_TABLE_FIXTURE
            : codeMorph
              ? CODE_MORPH_DOCUMENT
              : highlightedCode
                ? HIGHLIGHTED_CODE_DOCUMENT
                : RICH_TEXT_DOCUMENT_FIXTURE)),
    [draftId, highlightedCode, codeMorph, table, typography]
  );
  const [reading, setReading] = useState(false);
  const [previewContent, setPreviewContent] = useState(initialContent);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [status, setStatus] = useState("Loading editor");
  const [schemaNodes, setSchemaNodes] = useState("");
  const articleEndRef = useRef<HTMLDivElement>(null);
  const hasReadingPreview = typography || highlightedCode || table;

  const saveDraft = () => {
    if (!editor) return;

    const saved = saveRichTextDraft(draftId, editor.getJSON(), {
      slug: draftId,
      status: "DRAFT",
      title: "Browser smoke test",
    });
    setStatus(saved ? "Draft saved" : "Draft save failed");
  };

  const restoreDraft = () => {
    const draft = readRichTextDraft(draftId);

    if (!editor || !draft) {
      setStatus("No draft found");
      return;
    }

    editor.commands.setContent(normalizeRichTextDocument(draft.content), {
      emitUpdate: true,
      errorOnInvalidContent: true,
    });
    setStatus("Draft restored");
  };

  if (multiple) {
    return (
      <main className="grid gap-6 p-6 md:grid-cols-2">
        {(["First editor", "Second editor"] as const).map((label) => (
          <section key={label} aria-label={label} className="h-[700px] min-w-0">
            <RichText
              content={highlightedCode ? HIGHLIGHTED_CODE_DOCUMENT : RICH_TEXT_TABLE_FIXTURE}
            />
          </section>
        ))}
      </main>
    );
  }

  if (outline) {
    return (
      <ArticleOutlineProvider>
        <ArticleLayout
          body={
            <ArticleBody
              content={JSON.stringify(OUTLINE_DOCUMENT)}
              contentType="JSON"
              outlineLabel="On this page"
            />
          }
          endRef={articleEndRef}
          hero={<h1 className="mx-auto max-w-3xl py-24 text-3xl">Article outline regression</h1>}
          label="On this page"
        />
        <ArticleActionBar
          article={{
            id: 1,
            isInReadingList: false,
            isLiked: false,
            likesCount: 0,
            slug: "outline-regression",
            summary: "",
            title: "Article outline regression",
          }}
          articleEndRef={articleEndRef}
        />
      </ArticleOutlineProvider>
    );
  }

  if (modal) {
    return <RichTextModalTestClient postId={postId} />;
  }

  return (
    <main className="bg-background text-foreground mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-2">
        {hasReadingPreview ? (
          <Button
            data-testid="toggle-reading"
            size="sm"
            variant="secondary"
            onPress={() => {
              if (!reading && editor) setPreviewContent(editor.getJSON());
              setReading(!reading);
            }}
          >
            {reading ? "Edit specimen" : "Read specimen"}
          </Button>
        ) : null}
        <Button data-testid="save-draft" size="sm" variant="secondary" onPress={saveDraft}>
          Save test draft
        </Button>
        <Button
          data-testid="clear-editor"
          size="sm"
          variant="secondary"
          onPress={() => {
            editor?.commands.clearContent();
            setStatus("Editor cleared");
          }}
        >
          Clear editor
        </Button>
        <Button data-testid="restore-draft" size="sm" variant="secondary" onPress={restoreDraft}>
          Restore test draft
        </Button>
        <Button
          data-testid="clear-draft"
          size="sm"
          variant="secondary"
          onPress={() => {
            clearRichTextDraft(draftId);
            setStatus("Draft cleared");
          }}
        >
          Clear test draft
        </Button>
        <output data-testid="draft-status">{status}</output>
        <output className="sr-only" data-testid="schema-nodes">
          {schemaNodes}
        </output>
      </header>

      <section className="border-separator min-h-[70vh] flex-1 overflow-hidden rounded-2xl border">
        {reading ? (
          <ArticleBody
            content={JSON.stringify(previewContent)}
            contentType="JSON"
            showTableOfContents={false}
          />
        ) : (
          <RichText
            content={hasReadingPreview ? previewContent : initialContent}
            onContentError={(error) => setStatus(`Content error: ${error.message}`)}
            onReady={(readyEditor) => {
              setEditor(readyEditor);
              setSchemaNodes(Object.keys(readyEditor.schema.nodes).sort().join(","));
              setStatus("Editor ready");
            }}
          />
        )}
      </section>
    </main>
  );
}
