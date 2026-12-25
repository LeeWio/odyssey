"use client";
import {
  EMPTY_DOC,
  normalizeRichTextDocument,
} from "@/components/rich-text/utils/document-normalizer";

import { Button } from "@heroui/react";
import type { Editor, JSONContent } from "@tiptap/react";
import { useMemo, useRef, useState } from "react";
import type { OpenApiComponents } from "@/lib/features/openapi/openapi.generated";

import { HIGHLIGHTED_CODE_BLOCK } from "@/components/rich-text/extensions/code-block/schema/code-block-schema";
import { RichText } from "@/components/rich-text/rich-text";
import { RevisionComparison } from "@/components/rich-text/revision-history-dialog";
import { RichTextModalTestClient } from "./rich-text-modal-test-client";
import { AUDIO_DOCUMENT } from "@/components/rich-text/testing/audio.fixture";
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
const MERMAID_PREVIEW_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph" },
    {
      type: HIGHLIGHTED_CODE_BLOCK,
      attrs: {
        chrome: "segment",
        frame: "inset",
        snippets: [
          {
            name: "display-pipeline.mmd",
            language: "mermaid",
            code: "flowchart LR\n  input[DP input] --> bridge[GMSL2 bridge]\n  bridge --> dpu[DPU0 compositor]\n  dpu --> display[Display output]",
          },
        ],
      },
    },
    { type: "paragraph" },
  ],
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

const IMAGE_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph" },
    {
      type: "image",
      attrs: { src: "/zelda-landscape.jpg", alt: "Hyrule landscape", widthPercent: 65 },
    },
    { type: "image", attrs: { src: "/zelda-hero.webp", alt: "Hyrule artwork", widthPercent: 65 } },
    { type: "paragraph" },
  ],
};

const VIDEO_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    { type: "youtube", attrs: { src: "https://www.youtube.com/watch?v=jNQXAC9IVRw" } },
    { type: "paragraph" },
  ],
};

const CALLOUT_DOCUMENT: JSONContent = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "从山脚的林场出发，沿着溪流向北走。过了木桥，就是通往山脊的石阶。" },
      ],
    },
    ...[
      ["note", "木桥旁的岔路通往旧林场，地图上标的是它以前的名字。"],
      ["tip", "在林线下的最后一处水源补满水。上到山脊后，离下一处补给还有两小时。"],
      ["warning", "雨后石阶湿滑。遇到浓雾时，沿原路返回木桥。"],
    ].map(([kind, text]) => ({
      type: "callout",
      attrs: { kind, language: "zh" },
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    })),
    { type: "paragraph" },
  ],
};

const LIFECYCLE_DOCUMENTS = {
  first: {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "春日徒步计划" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "沿着溪谷向北走，午后在林线下休息。这个文档来自受控 value。",
          },
        ],
      },
    ],
  } satisfies JSONContent,
  second: {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "秋夜写作提纲" }],
      },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "先写场景，再写人物的动作。" }],
              },
            ],
          },
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "最后留下一个可以回看的问题。" }],
              },
            ],
          },
        ],
      },
    ],
  } satisfies JSONContent,
};

const REVISION_PREVIEW_DIFF: OpenApiComponents["schemas"]["PostDiffResponse"] = {
  title: { changed: true, original: "春日徒步计划", revised: "秋夜写作提纲", diffHtml: "" },
  summary: { changed: false, original: "", revised: "", diffHtml: "" },
  content: {
    changed: true,
    original: JSON.stringify({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "上一版正文" }] }],
    }),
    revised: JSON.stringify({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "当前版本" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "正文会以阅读模式呈现，方便快速判断结构和内容变化。" }],
        },
      ],
    }),
    diffHtml: "",
  },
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
  video = false,
  audio = false,
  slash = false,
  images = false,
  callouts = false,
  highlightedCode = false,
  mermaid = false,
  codeMorph = false,
  lifecycle = false,
  revision = false,
  postId,
}: {
  table?: boolean;
  multiple?: boolean;
  typography?: boolean;
  outline?: boolean;
  modal?: boolean;
  video?: boolean;
  audio?: boolean;
  slash?: boolean;
  images?: boolean;
  callouts?: boolean;
  highlightedCode?: boolean;
  mermaid?: boolean;
  codeMorph?: boolean;
  lifecycle?: boolean;
  revision?: boolean;
  postId?: string;
}) {
  let draftId = TEST_DRAFT_ID;
  let specimen = RICH_TEXT_DOCUMENT_FIXTURE;
  if (table) {
    draftId = "browser-table";
    specimen = RICH_TEXT_TABLE_FIXTURE;
  } else if (codeMorph) {
    draftId = "code-morph-preview";
    specimen = CODE_MORPH_DOCUMENT;
  } else if (highlightedCode) {
    draftId = "highlighted-code-preview";
    specimen = HIGHLIGHTED_CODE_DOCUMENT;
  } else if (mermaid) {
    draftId = "mermaid-preview";
    specimen = MERMAID_PREVIEW_DOCUMENT;
  } else if (images) {
    draftId = "image-preview";
    specimen = IMAGE_DOCUMENT;
  } else if (slash) {
    draftId = "slash-preview";
    specimen = EMPTY_DOC;
  } else if (audio) {
    draftId = "audio-preview";
    specimen = AUDIO_DOCUMENT;
  } else if (video) {
    draftId = "video-preview";
    specimen = VIDEO_DOCUMENT;
  } else if (callouts) {
    draftId = "callout-preview";
    specimen = CALLOUT_DOCUMENT;
  }
  const initialContent = useMemo<JSONContent>(
    () =>
      typography ? RICH_TEXT_TYPOGRAPHY_FIXTURE : (readRichTextDraft(draftId)?.content ?? specimen),
    [draftId, specimen, typography]
  );
  const [reading, setReading] = useState(false);
  const [previewContent, setPreviewContent] = useState(initialContent);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [status, setStatus] = useState("Loading editor");
  const [schemaNodes, setSchemaNodes] = useState("");
  const articleEndRef = useRef<HTMLDivElement>(null);
  const hasReadingPreview =
    images || audio || video || callouts || typography || highlightedCode || mermaid || table;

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

  if (lifecycle) return <LifecyclePreview />;
  if (revision) return <RevisionPreview />;

  if (multiple) {
    return (
      <main className="grid gap-6 p-6 md:grid-cols-2">
        {(["First editor", "Second editor"] as const).map((label) => (
          <section key={label} aria-label={label} className="h-[700px] min-w-0">
            <RichText
              content={
                highlightedCode
                  ? HIGHLIGHTED_CODE_DOCUMENT
                  : mermaid
                    ? MERMAID_PREVIEW_DOCUMENT
                    : RICH_TEXT_TABLE_FIXTURE
              }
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
              if (slash && readyEditor.isEmpty)
                readyEditor.chain().focus().insertContent("/").run();
              setSchemaNodes(Object.keys(readyEditor.schema.nodes).sort().join(","));
              setStatus("Editor ready");
            }}
          />
        )}
      </section>
    </main>
  );
}

function LifecyclePreview() {
  const [value, setValue] = useState<JSONContent>(LIFECYCLE_DOCUMENTS.first);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [updates, setUpdates] = useState(0);
  const [activeDocument, setActiveDocument] = useState<"first" | "second">("first");
  const [lastChange, setLastChange] = useState("等待正文变化");

  return (
    <main className="bg-background text-foreground mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            data-testid="lifecycle-first"
            variant={activeDocument === "first" ? "secondary" : "tertiary"}
            onPress={() => {
              setActiveDocument("first");
              setValue(LIFECYCLE_DOCUMENTS.first);
              setLastChange("已切换到春日徒步计划");
            }}
          >
            春日徒步计划
          </Button>
          <Button
            data-testid="lifecycle-second"
            variant={activeDocument === "second" ? "secondary" : "tertiary"}
            onPress={() => {
              setActiveDocument("second");
              setValue(LIFECYCLE_DOCUMENTS.second);
              setLastChange("已切换到秋夜写作提纲");
            }}
          >
            秋夜写作提纲
          </Button>
          <Button variant="tertiary" onPress={() => setIsReadOnly((current) => !current)}>
            {isReadOnly ? "继续编辑" : "只读预览"}
          </Button>
        </div>
        <p className="text-muted text-sm" data-testid="lifecycle-status" aria-live="polite">
          {lastChange}
        </p>
        <output data-testid="document-updates">正文变更 {updates} 次</output>
      </header>
      <section className="border-separator min-h-[70vh] overflow-hidden rounded-2xl border">
        <RichText
          content={LIFECYCLE_DOCUMENTS.second}
          value={value}
          isReadOnly={isReadOnly}
          showTableOfContents
          onUpdate={() => setUpdates((count) => count + 1)}
          onValueChange={(nextValue, details) => {
            setValue(nextValue);
            setLastChange(`已同步 ${details.characterCount} 个字符`);
          }}
        />
      </section>
    </main>
  );
}

function RevisionPreview() {
  return (
    <main className="bg-background text-foreground mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-xl font-semibold">Version comparison</h1>
        <p className="text-muted text-sm">
          正文版本会以阅读模式并排呈现，源 JSON 只在内容无法解析时作为回退。
        </p>
      </header>
      <section aria-label="Version comparison" className="border-separator rounded-2xl border p-4">
        <RevisionComparison diff={REVISION_PREVIEW_DIFF} baseVersion={2} targetVersion={3} />
      </section>
    </main>
  );
}
