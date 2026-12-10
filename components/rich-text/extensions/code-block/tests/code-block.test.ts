import { Editor, generateHTML, generateJSON, type JSONContent } from "@tiptap/core";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vitest";
import { normalizeRichTextDocument } from "../../../utils/document-normalizer";
import {
  CodeBlockTextSchema,
  CodeSnippetSchema,
  HighlightedCodeBlockSchema,
} from "../schema/code-block-schema";
import { codeFiles, codeText, normalizeCodeDocument } from "../utils/code-model";
import { CodeEditing } from "../code-editing";
import { codeFilesKey } from "../storage/code-editing-state";
import { matchMorphTokens, splitMorphTokens } from "../utils/code-morph-tokens";
import { codeFocusRanges, selectedCodeLines, toggleCodeFocus } from "../utils/code-presentation";
import { getSnippetLabel, readCodeSnippets } from "../utils/code-snippets";
import { highlightCode } from "../highlighting/highlight-code";
import { TextSelection } from "@tiptap/pm/state";

const snippets = [
  {
    name: 'example "one" & more.ts',
    language: "ts",
    code: '  const value = "<script>";\n\n\tvalue;\n',
  },
  { language: null, code: "" },
];
const legacy: JSONContent = {
  type: "doc",
  content: [
    {
      type: "highlightedCodeBlock",
      attrs: { chrome: "segment", frame: "inset", snippets, showLineNumbers: false },
    },
  ],
};
const document = normalizeRichTextDocument(legacy);
const extensions = () => [
  StarterKit.configure({ codeBlock: false }),
  CodeBlockTextSchema,
  CodeSnippetSchema,
  HighlightedCodeBlockSchema,
  Markdown,
];

describe("native code topic", () => {
  it("toggles the lines covered by the live selection, preserving other focus ranges", () => {
    const source = "one\r\ntwo\r\nthree\r\nfour";
    const selection = selectedCodeLines(source, 5, 17);
    expect(selection).toEqual({ from: 1, count: 2 });
    expect(selectedCodeLines(source, 10, 10)).toEqual({ from: 2, count: 1 });
    expect(toggleCodeFocus("1, 4", 4, selection)).toBe("1-4");
    expect(toggleCodeFocus("1-4", 4, selection)).toBe("1, 4");
  });
  it("migrates legacy sources to text without losing whitespace and is idempotent", () => {
    expect(codeFiles(document.content![0]!)).toMatchObject(snippets);
    expect(document.content![0]!.attrs).not.toHaveProperty("snippets");
    expect(normalizeRichTextDocument(document)).toEqual(document);
    expect(document.content![0]!.content![0]!.content![0]!.text).toBe(snippets[0]!.code);
  });
  it("preserves reserved identities and repairs duplicates", () => {
    const content = normalizeCodeDocument({
      type: "doc",
      content: [
        { type: "codeBlock" },
        { type: "codeBlock", attrs: { codeId: "code-1" } },
        { type: "codeBlock", attrs: { codeId: "code-1" } },
      ],
    });
    expect(content.content![1]!.attrs!.codeId).toBe("code-1");
    expect(new Set(content.content!.map((node) => node.attrs!.codeId)).size).toBe(3);
  });
  it("prefers new text over stale legacy attributes", () => {
    const mixed = structuredClone(document);
    mixed.content![0]!.attrs!.snippets = [{ code: "stale", language: null }];
    expect(normalizeCodeDocument(mixed)).toEqual(document);
  });
  it.each(["segment", "windows", "none"])(
    "round-trips HTML and Markdown with %s chrome",
    (chrome) => {
      const content = normalizeCodeDocument({
        ...legacy,
        content: [
          {
            ...legacy.content![0],
            attrs: {
              chrome,
              frame: "solid",
              snippets: snippets.slice(0, chrome === "segment" ? 2 : 1),
              showLineNumbers: false,
            },
          },
        ],
      });
      const html = generateHTML(content, extensions());
      expect(html).toContain("&lt;script&gt;");
      expect(generateJSON(html, extensions())).toEqual(content);
      const editor = new Editor({ extensions: extensions() });
      try {
        expect(editor.markdown!.parse(editor.markdown!.serialize(content))).toEqual(content);
        expect(editor.markdown!.parse("```ts\nconst ordinary = true;\n```").content![0]!.type).toBe(
          "codeBlock"
        );
      } finally {
        editor.destroy();
      }
    }
  );
  it.each(["\r\n", "\r", "\n"])(
    "preserves %j line endings, empty files and unknown languages in group exports",
    (newline) => {
      const content = normalizeCodeDocument({
        type: "doc",
        content: [
          {
            type: "highlightedCodeBlock",
            attrs: {
              snippets: [
                { code: `a${newline}b${newline}`, name: '<>&"', language: "unrecognized" },
                { code: "", language: null },
              ],
            },
          },
        ],
      });
      expect(generateJSON(generateHTML(content, extensions()), extensions())).toEqual(content);
      const editor = new Editor({ extensions: extensions() });
      try {
        expect(editor.markdown!.parse(editor.markdown!.serialize(content))).toEqual(content);
      } finally {
        editor.destroy();
      }
    }
  );
  it("uses native text selection and history for source editing", () => {
    const editor = new Editor({ extensions: [...extensions(), CodeEditing], content: document });
    try {
      editor.commands.setTextSelection(2);
      editor.commands.insertContent("X");
      expect(editor.state.doc.textContent).toContain("X  const");
      editor.commands.undo();
      expect(editor.getJSON().content![0]).toEqual(document.content![0]);
      editor.commands.redo();
      expect(editor.state.doc.textContent).toContain("X  const");
      const second = 1 + editor.state.doc.firstChild!.firstChild!.nodeSize;
      editor.view.dispatch(
        editor.state.tr.setSelection(TextSelection.create(editor.state.doc, second + 1))
      );
      expect(
        codeFilesKey.getState(editor.state)?.active.get(document.content![0]!.attrs!.codeId)
      ).toBe(document.content![0]!.content![1]!.attrs!.codeId);
    } finally {
      editor.destroy();
    }
  });
  it("preserves single-file metadata in Markdown and uses safe fences for ordinary source", () => {
    const editor = new Editor({ extensions: extensions() });
    try {
      const content = {
        type: "doc",
        content: [
          {
            type: "codeBlock",
            attrs: {
              codeId: "single",
              fileName: null,
              highlight: null,
              presentation: null,
              name: "index.ts",
              language: "ts",
              chrome: "none",
              frame: "solid",
              showLineNumbers: false,
            },
            content: [{ type: "text", text: "a\r\nb\r\n" }],
          },
        ],
      };
      expect(editor.markdown!.parse(editor.markdown!.serialize(content))).toEqual(content);
      const ordinary = {
        type: "doc",
        content: [
          {
            type: "codeBlock",
            attrs: { language: "md" },
            content: [{ type: "text", text: "```html\n<script>\n```" }],
          },
        ],
      };
      expect(
        editor.markdown!.parse(editor.markdown!.serialize(ordinary)).content![0]!.content
      ).toEqual(ordinary.content[0]!.content);
    } finally {
      editor.destroy();
    }
  });
  it("validates presentation metadata and preserves it through HTML and Markdown", () => {
    const content = normalizeCodeDocument({
      type: "doc",
      content: [
        {
          type: "highlightedCodeBlock",
          attrs: {
            presentation: {
              autoplay: true,
              defaultStep: 1,
              duration: 5000,
              theme: "light",
              accent: "#3e6aba",
              surface: "url(example)",
              unknown: true,
            },
            snippets: [
              { code: "let value = 1;\r\n", fileName: 'x<&".ts', highlight: "1 - 3, 5" },
              { code: "let value = 2;", highlight: "9-2" },
            ],
          },
        },
      ],
    });
    const block = content.content![0]!;
    expect(block.attrs!.presentation).toEqual({
      autoplay: true,
      defaultStep: 1,
      duration: 1000,
      theme: "light",
      accent: "#3e6aba",
    });
    expect(codeFiles(block)).toMatchObject([
      { fileName: 'x<&".ts', highlight: "1-3, 5", code: "let value = 1;\r\n" },
      { code: "let value = 2;" },
    ]);
    expect(block.content![1]!.attrs!.highlight).toBeNull();
    expect(generateJSON(generateHTML(content, extensions()), extensions())).toEqual(content);
    const editor = new Editor({ extensions: extensions() });
    try {
      expect(editor.markdown!.parse(editor.markdown!.serialize(content))).toEqual(content);
    } finally {
      editor.destroy();
    }
    expect(codeFocusRanges("2-4, 3, 5, 9-12", 10)).toEqual([
      { from: 1, count: 4 },
      { from: 8, count: 2 },
    ]);
  });
  it("matches repeated tokens by context and bounds work on long input", () => {
    expect(matchMorphTokens(["+", "x", "y"], ["+", "+", "x", "y"])).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(splitMorphTokens("α\r\n  x😀")).toEqual([
      { start: 0, text: "α" },
      { start: 5, text: "x" },
      { start: 6, text: "😀" },
    ]);
    expect(splitMorphTokens("x".repeat(8001))).toBeNull();
    expect(splitMorphTokens("+".repeat(501))).toBeNull();
    expect(matchMorphTokens(Array<string>(501).fill("+"), ["+"])).toEqual([]);
  });
  it("indents and outdents selected source including an empty first line", () => {
    const editor = new Editor({
      extensions: [...extensions(), CodeEditing],
      content: {
        type: "doc",
        content: [{ type: "codeBlock", content: [{ type: "text", text: "\nfirst" }] }],
      },
    });
    try {
      editor.commands.setTextSelection({ from: 1, to: 7 });
      editor.view.someProp("handleKeyDown", (handler) =>
        handler(editor.view, new KeyboardEvent("keydown", { key: "Tab" }))
      );
      expect(editor.state.doc.firstChild!.textContent).toBe("  \n  first");
      editor.view.someProp("handleKeyDown", (handler) =>
        handler(editor.view, new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }))
      );
      expect(editor.state.doc.firstChild!.textContent).toBe("\nfirst");
    } finally {
      editor.destroy();
    }
  });
  it.each([
    { ending: "\n", group: false, backward: false },
    { ending: "\r\n", group: false, backward: false },
    { ending: "\r", group: false, backward: true },
    { ending: "\n", group: true, backward: true },
    { ending: "\r\n", group: true, backward: true },
    { ending: "\r", group: true, backward: false },
  ])("preserves $ending while editing code (group: $group)", ({ ending, group, backward }) => {
    const text = `  one${ending}    two${ending}last`;
    const source = { type: "text", text };
    const node = group
      ? { type: "highlightedCodeBlock", content: [{ type: "codeSnippet", content: [source] }] }
      : { type: "codeBlock", content: [source] };
    const content = { type: "doc", content: [node] };
    const editor = new Editor({
      extensions: [...extensions(), CodeEditing],
      content: generateHTML(content, extensions()),
    });
    const start = group ? 2 : 1;
    const second = start + 5 + ending.length;
    const third = second + 7 + ending.length;
    const key = (key: string, shiftKey = false) =>
      editor.view.someProp("handleKeyDown", (handler) =>
        handler(editor.view, new KeyboardEvent("keydown", { key, shiftKey }))
      );

    try {
      editor.commands.setTextSelection(second + 7);
      expect(key("Enter")).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe(
        `  one${ending}    two${ending}    ${ending}last`
      );
      expect(editor.state.selection.head).toBe(second + 7 + ending.length + 4);
      const exported = generateJSON(editor.getHTML(), extensions());
      expect(codeText(exported)).toBe(editor.state.doc.textContent);
      expect(editor.commands.undo()).toBe(true);

      editor.commands.setTextSelection(second + 7);
      expect(key("Tab", true)).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe(`  one${ending}  two${ending}last`);
      expect(editor.commands.undo()).toBe(true);

      editor.view.dispatch(
        editor.state.tr.setSelection(
          TextSelection.create(editor.state.doc, backward ? third : start, backward ? start : third)
        )
      );
      expect(key("Tab")).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe(
        `    one${ending}      two${ending}last`
      );
      expect(editor.state.selection.anchor > editor.state.selection.head).toBe(backward);
      expect(editor.commands.undo()).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe(text);
    } finally {
      editor.destroy();
    }
  });
  it.each(["\n", "\r\n", "\r"])(
    "exits a standalone code block after two %j line endings",
    (ending) => {
      const text = `code${ending}${ending}`;
      const editor = new Editor({
        extensions: [...extensions(), CodeEditing],
        content: {
          type: "doc",
          content: [{ type: "codeBlock", content: [{ type: "text", text }] }],
        },
      });
      try {
        editor.commands.setTextSelection(text.length + 1);
        expect(
          editor.view.someProp("handleKeyDown", (handler) =>
            handler(editor.view, new KeyboardEvent("keydown", { key: "Enter" }))
          )
        ).toBe(true);
        expect(editor.state.doc.firstChild!.textContent).toBe("code");
        expect(editor.state.selection.$head.parent.type.name).toBe("paragraph");
      } finally {
        editor.destroy();
      }
    }
  );
  it("uses the current line ending in mixed source and the previous ending on the final line", () => {
    const editor = new Editor({
      extensions: [...extensions(), CodeEditing],
      content: {
        type: "doc",
        content: [{ type: "codeBlock", content: [{ type: "text", text: "one\r\n  two\rthree" }] }],
      },
    });
    const enter = () =>
      editor.view.someProp("handleKeyDown", (handler) =>
        handler(editor.view, new KeyboardEvent("keydown", { key: "Enter" }))
      );
    try {
      editor.commands.setTextSelection(8);
      expect(enter()).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe("one\r\n  \r  two\rthree");
      editor.commands.setTextSelection(editor.state.doc.firstChild!.content.size + 1);
      expect(enter()).toBe(true);
      expect(editor.state.doc.firstChild!.textContent).toBe("one\r\n  \r  two\rthree\r");
    } finally {
      editor.destroy();
    }
  });
  it("labels unnamed files using language or localized fallback", () => {
    const [typed, plain] = readCodeSnippets([
      { language: "ts", code: "" },
      { language: null, code: "" },
    ]);
    expect(getSnippetLabel(typed!, "Untitled")).toBe("TypeScript");
    expect(getSnippetLabel(plain!, "Untitled")).toBe("Untitled");
  });
  it("uses aliases and dual themes with safe fallback", async () => {
    const tokens = await highlightCode(snippets[0]!);
    expect(tokens?.flat().find(({ content }) => content === "const")?.htmlStyle).toMatchObject({
      color: "#D73A49",
      "--shiki-dark": "#F97583",
    });
    await expect(highlightCode({ code: "sample", language: "unknown" })).resolves.toBeNull();
  });
  it("enforces total and line length budgets", async () => {
    await expect(highlightCode({ code: "x".repeat(2001), language: "ts" })).resolves.toBeNull();
    await expect(highlightCode({ code: "x\n".repeat(25001), language: "ts" })).resolves.toBeNull();
    expect(await highlightCode({ code: "x".repeat(2000), language: "ts" })).not.toBeNull();
    expect(await highlightCode({ code: "x\n".repeat(25000), language: "ts" })).not.toBeNull();
  });
});
