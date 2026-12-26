import { catalog } from "./music";
import type { JSONContent } from "@tiptap/core";
import { RICH_TEXT_DOCUMENT_FIXTURE } from "../../../components/rich-text/testing/rich-text-document.fixture";

import { AUDIO_DOCUMENT } from "../../../components/rich-text/testing/audio.fixture";

const code = "const result = " + '"'.repeat(80) + ";";

export const mobileArticle = {
  id: 321,
  title: "Mobile reading article",
  slug: "mobile-reading",
  summary: "A compact article used for mobile reading regression coverage.",
  contentType: "JSON",
  content: JSON.stringify({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2, id: "chapter-one", "data-toc-id": "chapter-one" },
        content: [{ type: "text", text: "Chapter one" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Opening paragraph. " },
          { type: "emoji", attrs: { name: "grinning_face_with_big_eyes" } },
          { type: "text", text: " Still on one line." },
        ],
      },
      {
        type: "codeBlock",
        attrs: { language: "typescript", chrome: "segment", frame: "inset" },
        content: [{ type: "text", text: code }],
      },
      {
        type: "image",
        attrs: {
          src: "/favicon.svg",
          alt: "Reading detail",
          caption: "A reading detail",
          widthPercent: 100,
          alignment: "center",
        },
      },
    ],
  }),
  status: "PUBLISHED",
  isFeatured: false,
  views: 12,
  likesCount: 2,
  favoritesCount: 1,
  isLiked: false,
  isFavorited: false,
  authorName: "Odyssey",
  authorAvatar: "",
  category: null,
  series: null,
  seriesOrder: null,
  tags: [],
  publishedAt: "2026-09-20T00:00:00Z",
  createdAt: "2026-09-20T00:00:00Z",
  updatedAt: "2026-09-20T00:00:00Z",
  navigation: null,
};

export const collectionArticle = {
  id: 123,
  slug: "collection-test",
  title: "Collection test article",
  contentType: "JSON",
  content: JSON.stringify({
    type: "doc",
    content: Array.from({ length: 30 }, (_, i) => ({
      type: "paragraph",
      content: [{ type: "text", text: `Paragraph ${i + 1}. Notes for the reading collection.` }],
    })),
  }),
  status: "PUBLISHED",
  isFeatured: false,
  views: 0,
  likesCount: 0,
  favoritesCount: 0,
  category: null,
  series: null,
  seriesOrder: null,
  createdAt: "2026-09-20T00:00:00Z",
  updatedAt: "2026-09-20T00:00:00Z",
};

export const readingListArticle = {
  id: 123,
  slug: "reading-loop",
  title: "Reading loop article",
  contentType: "JSON",
  content: JSON.stringify({
    type: "doc",
    content: Array.from({ length: 30 }, (_, index) => ({
      type: "paragraph",
      content: [
        { type: "text", text: `Paragraph ${index + 1}. A note for the later-reading action.` },
      ],
    })),
  }),
  status: "PUBLISHED",
  isFeatured: false,
  views: 0,
  likesCount: 0,
  favoritesCount: 0,
  isInReadingList: false,
  category: null,
  series: null,
  seriesOrder: null,
  createdAt: "2026-09-20T00:00:00Z",
  updatedAt: "2026-09-20T00:00:00Z",
};

export const designArticle = {
  id: 804,
  slug: "design-foundation",
  title: "A consistent space for reading and exploring",
  summary: "An article for checking the shared reading layout.",
  contentType: "JSON",
  content: JSON.stringify({
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Reading rhythm" }] },
      ...Array.from({ length: 12 }, () => ({
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Content comes first. Shared spacing and typography keep the reading experience predictable across screen sizes and themes.",
          },
        ],
      })),
    ],
  }),
  status: "PUBLISHED",
  isFeatured: true,
  views: 12,
  likesCount: 0,
  favoritesCount: 0,
  authorName: "Odyssey",
  category: null,
  series: null,
  seriesOrder: null,
  tags: [],
  publishedAt: "2026-10-01T00:00:00Z",
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
};

const paragraphs = Array.from({ length: 80 }, (_, index) => ({
  type: "paragraph",
  content: [{ type: "text", text: `Paragraph ${index + 1}. Read once, reveal once.` }],
}));

export const resumeArticle = {
  ...designArticle,
  id: 805,
  slug: "resume-reading",
  title: "A guide to focused reading",
  content: JSON.stringify({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 2, id: "chapter-one", "data-toc-id": "chapter-one" },
        content: [{ type: "text", text: "Chapter one" }],
      },
      ...paragraphs.slice(0, 25),
      {
        type: "heading",
        attrs: { level: 2, id: "chapter-two", "data-toc-id": "chapter-two" },
        content: [{ type: "text", text: "Chapter two" }],
      },
      ...paragraphs.slice(25, 50),
    ],
  }),
};

function entranceArticle(slug: string, content: JSONContent[]) {
  return {
    ...designArticle,
    id: 987654,
    slug,
    title: "Reader entrance regression",
    content: JSON.stringify({ type: "doc", content }),
    isFeatured: false,
  };
}

const readingParagraph = (text: string): JSONContent => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

const readingHeading = (id: string, text: string): JSONContent => ({
  type: "heading",
  attrs: { id, level: 2 },
  content: [{ type: "text", text }],
});

export const codeWrapSource = 'const path = "' + "a".repeat(620) + '";\n\n  usePath(path);\n';

const fieldNotesCode: JSONContent = {
  type: "highlightedCodeBlock",
  attrs: {
    snippets: [
      {
        name: "Recorder",
        fileName: "recorder.ts",
        language: "typescript",
        code: "export function summarize(samples: number[]) {\n  const peak = Math.max(...samples.map(Math.abs));\n  return { peak, count: samples.length };\n}",
      },
      {
        name: "Report",
        fileName: "report.py",
        language: "python",
        code: 'def report(peak, count):\n    return {"peak": round(peak, 2), "samples": count}',
      },
    ],
  },
};

const nestedBlocks = (RICH_TEXT_DOCUMENT_FIXTURE.content ?? [])
  .filter((node) =>
    ["bulletList", "taskList", "table", "columns", "details", "image"].includes(node.type ?? "")
  )
  .map((node) =>
    node.type === "columns"
      ? {
          ...node,
          content: node.content?.map((column, index) =>
            index === 0
              ? { ...column, content: [...(column.content ?? []), fieldNotesCode] }
              : column
          ),
        }
      : node
  );

const fieldNotesArticle = {
  ...entranceArticle("entrance-field-notes", [
    readingHeading("field-notes-opening", "Before the city wakes"),
    readingParagraph(
      "We brought a compact recorder to three spots along the river. The same 30-second take at each stop gave us a small, comparable record of how the morning opened."
    ),
    readingHeading("field-notes-route", "The route"),
    readingParagraph(
      "At the bridge we heard traffic first. Under the trees along the bank, footsteps and birds carried much farther. We took the final reading from the square after the market opened."
    ),
    {
      type: "table",
      content: [
        ["Location", "Time", "Observed sound"],
        ["Old bridge", "06:10", "Low traffic hum"],
        ["River path", "06:35", "Birdsong and footsteps"],
        ["Market square", "07:10", "Voices and bicycle bells"],
      ].map((row, index) => ({
        type: "tableRow",
        content: row.map((cell) => ({
          type: index === 0 ? "tableHeader" : "tableCell",
          content: [readingParagraph(cell)],
        })),
      })),
    },
    readingHeading("field-notes-recording", "Reviewing the takes"),
    readingParagraph(
      "We kept the original clips and used a short script to record the peak level alongside the number of samples in each take."
    ),
    fieldNotesCode,
    readingHeading("field-notes-comparison", "Two ways to listen"),
    {
      type: "columns",
      attrs: { widths: [1, 1] },
      content: [
        {
          type: "column",
          content: [
            readingParagraph("Listen for the background first."),
            readingParagraph(
              "Note the continuous hum, then replay the clip for individual sounds."
            ),
          ],
        },
        {
          type: "column",
          content: [
            readingParagraph("Read the measurements beside your notes."),
            readingParagraph(
              "A high peak might be one passing bicycle. Compare the full take before judging the location."
            ),
          ],
        },
      ],
    },
    {
      type: "details",
      attrs: { open: false },
      content: [
        { type: "detailsSummary", content: [{ type: "text", text: "How we chose the stops" }] },
        {
          type: "detailsContent",
          content: [readingParagraph("Each stop was a five-minute walk from the last.")],
        },
      ],
    },
    {
      type: "image",
      attrs: {
        src: "/odyssey-hero.webp",
        alt: "Odyssey landscape",
        caption: "A quiet interval before the next take.",
        alignment: "center",
        widthPercent: 75,
      },
    },
    readingHeading("field-notes-repeat", "Taking the route again"),
    readingParagraph(
      "Next time we will follow the route in reverse. That should make it easier to tell what belongs to a place and what changes as the city wakes up."
    ),
  ]),
  id: 806,
  title: "A morning on the river",
  summary:
    "Field notes from three listening stops, with a route table and a short recording script.",
};

const fixtures = [
  {
    ...entranceArticle("article-music", AUDIO_DOCUMENT.content ?? []),
    id: 876,
    music: { autoplay: true, tracks: catalog.data },
  },
  entranceArticle("audio-player", AUDIO_DOCUMENT.content ?? []),
  mobileArticle,
  collectionArticle,
  readingListArticle,
  designArticle,
  resumeArticle,
  fieldNotesArticle,
  entranceArticle("entrance-regression", paragraphs),
  {
    ...entranceArticle("entrance-series", paragraphs),
    series: {
      id: 17,
      name: "Reading series",
      slug: "reading-series",
      isPublished: true,
      postsCount: 5,
      createdAt: "2026-09-20T00:00:00Z",
    },
    seriesOrder: 2,
  },
  entranceArticle("entrance-nested", [...paragraphs, ...nestedBlocks, ...paragraphs]),
  entranceArticle("entrance-extensions", [
    ...paragraphs.slice(0, 20),
    ...(RICH_TEXT_DOCUMENT_FIXTURE.content ?? []).filter((node) =>
      ["codeBlock", "table", "audio", "attachment", "youtube", "blockMath"].includes(
        node.type ?? ""
      )
    ),
    ...paragraphs.slice(0, 15),
  ]),
  entranceArticle("entrance-tall", [
    ...paragraphs,
    {
      type: "blockquote",
      content: Array.from({ length: 100 }, () => ({
        type: "paragraph",
        content: [
          { type: "text", text: "A long quotation used to exercise the tall-block reveal." },
        ],
      })),
    },
  ]),
  entranceArticle("entrance-compatibility", [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Text from an older format.", marks: [{ type: "legacyMark" }] },
      ],
    },
    { type: "legacyBlock" },
    {
      type: "paragraph",
      content: [{ type: "text", text: "The rest of the article remains readable." }],
    },
  ]),
  entranceArticle("entrance-copy", [
    {
      type: "codeBlock",
      attrs: { language: "typescript", chrome: "segment" },
      content: [{ type: "text", text: "const answer = 42;" }],
    },
  ]),
  entranceArticle("highlighted-code", [
    {
      type: "highlightedCodeBlock",
      attrs: {
        snippets: [
          {
            name: "Basic",
            language: "typescript",
            code: "export const answer: number = 42;\n\n  console.log(answer);\n",
          },
          {
            name: "example.py",
            language: "python",
            code: `message = "${"A long line ".repeat(18)}"\nprint(message)\n`,
          },
        ],
      },
    },
  ]),
  entranceArticle("mermaid-reading", [
    {
      type: "codeBlock",
      attrs: { showLineNumbers: false },
      content: [{ type: "text", text: "project/\n├── src/\n│   └── index.ts\n└── README.md" }],
    },
    {
      type: "codeBlock",
      attrs: { language: "mermaid", showLineNumbers: false },
      content: [{ type: "text", text: 'pie\n  "A" : 60\n  "B" : 40' }],
    },
    {
      type: "codeBlock",
      attrs: { language: "mermaid", showLineNumbers: false },
      content: [
        { type: "text", text: "flowchart LR\n  A[Start] --> B[Review]\n  B --> C[Publish]" },
      ],
    },
  ]),
  entranceArticle("mermaid-files", [
    {
      type: "highlightedCodeBlock",
      attrs: {
        chrome: "segment",
        snippets: [
          { name: "flow.mmd", language: "mermaid", code: "flowchart LR\n  A --> B" },
          { name: "main.ts", language: "typescript", code: "const answer = 42;" },
          { name: "invalid.mmd", language: "mermaid", code: "invalid diagram" },
        ],
      },
    },
  ]),
  entranceArticle("code-wrap", [
    readingHeading("example", "Code example"),
    {
      type: "highlightedCodeBlock",
      attrs: {
        chrome: "windows",
        presentation: { maxHeight: 168, longLines: "fade" },
        snippets: [
          { name: "example.ts", language: "typescript", code: codeWrapSource, highlight: "1" },
        ],
      },
    },
    {
      type: "codeBlock",
      attrs: { showLineNumbers: false },
      content: [{ type: "text", text: "x".repeat(180) + "\nsecond line" }],
    },
  ]),
];

export const articles = new Map(fixtures.map((fixture) => [fixture.slug, fixture]));
