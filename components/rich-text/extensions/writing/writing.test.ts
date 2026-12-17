import { describe, expect, it, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { editBlocks, blocksOf, shiftSection } from "./commands/blocks";
import { applyTypography, copyStyle, paint } from "./commands/format";
import {
  insertWritingContent,
  makeTemplate,
  capture,
  readSnippets,
  storeSnippets,
} from "./utils/library";
import { polishText, writingStats } from "./utils/text";
import { WritingFolds, toggleFold, folds } from "./fold";

let editor: Editor;
function start(content: string) {
  editor = new Editor({
    extensions: [StarterKit.configure({ trailingNode: false }), WritingFolds],
    content,
  });
  return editor.state.doc;
}
afterEach(() => editor?.destroy());

describe("long-form writing", () => {
  it("counts mixed prose and estimates reading time", () => {
    expect(writingStats("好呀! 2026 It's long-form.")).toEqual({ han: 2, words: 2, minutes: 1 });
    expect(writingStats("汉".repeat(401)).minutes).toBe(2);
    expect(writingStats("")).toEqual({ han: 0, words: 0, minutes: 0 });
  });
  it("leaves URLs, decimals and email alone", () => {
    expect(polishText("版本3.14,请看 https://example.org/a?b=1 或 a@b.co")).toBe(
      "版本 3.14，请看 https://example.org/a?b=1 或 a@b.co"
    );
    expect(polishText("Hello,  world!")).toBe("Hello,  world!");
  });
  it("keeps structure, marks, links and code intact when polishing across mark boundaries", () => {
    const doc = start(
      '<p>读<strong>API</strong>文档,看<a href="https://example.org">原Link</a></p><pre><code>读API,看</code></pre>'
    );
    expect(applyTypography(editor, doc)).toBe(true);
    expect(editor.state.doc.firstChild?.textContent).toBe("读 API 文档，看原Link");
    expect(editor.getHTML()).toContain("<strong> API</strong>");
    expect(editor.state.doc.lastChild?.textContent).toBe("读API,看");
    expect(applyTypography(editor, doc)).toBe(false);
    editor.commands.undo();
    expect(editor.state.doc.eq(doc)).toBe(true);
  });
  it("moves complete sibling sections and rejects drops into their descendants", () => {
    const doc = start("<h2>A</h2><p>a</p><h3>B</h3><p>b</p><h2>C</h2><p>c</p>");
    const blocks = blocksOf(doc);
    expect(blocks[0].end).toBe(4);
    expect(shiftSection(blocks, 0, 1)).toBe(6);
    expect(shiftSection(blocks, 4, -1)).toBe(0);
    expect(editBlocks(editor, doc, 0, 4, { move: 2 })).toBe(false);
    expect(editBlocks(editor, doc, 0, 4, { move: 6 })).toBe(true);
    expect(editor.state.doc.textContent).toBe("CcAaBb");
    expect(editBlocks(editor, doc, 0, 2, "delete")).toBe(false);
    editor.commands.undo();
    expect(editor.state.doc.eq(doc)).toBe(true);
  });
  it("does not flatten unsupported blocks or leave a partially converted range", () => {
    const doc = start("<p>a</p><blockquote><p>b</p></blockquote>");
    expect(editBlocks(editor, doc, 0, 2, { convert: 1 })).toBe(false);
    expect(editor.state.doc).toBe(doc);
    expect(editBlocks(editor, doc, 0, 2, "delete")).toBe(true);
    expect(editor.isEmpty).toBe(true);
    editor.commands.undo();
    expect(editor.state.doc.eq(doc)).toBe(true);
  });
  it("keeps folding local to the editor and reveals a selected hidden paragraph", () => {
    const doc = start("<h2>A</h2><p>Body</p>");
    toggleFold(editor, 0);
    expect(folds.getState(editor.state)?.find().length).toBe(2);
    expect(editor.state.doc).toBe(doc);
    editor.commands.setTextSelection(5);
    expect(folds.getState(editor.state)?.find()).toHaveLength(0);
  });
  it("keeps an unrelated folded section closed as the writer continues", () => {
    start("<h2>A</h2><p>Hidden</p><h2>B</h2><p>Visible</p>");
    toggleFold(editor, 0);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.commands.insertContent("!");
    expect(folds.getState(editor.state)?.find()).toHaveLength(2);
  });
  it("preserves the target link when copying bold", () => {
    start('<p><b>abc</b></p><p><a href="https://example.org">def</a></p>');
    editor.commands.setTextSelection({ from: 1, to: 4 });
    const style = copyStyle(editor)!;
    editor.commands.setTextSelection({ from: 6, to: 9 });
    expect(paint(editor, style)).toBe(true);
    expect(editor.state.doc.lastChild?.firstChild?.marks.map((m) => m.type.name)).toEqual(
      expect.arrayContaining(["link", "bold"])
    );
  });
  it("validates local snippets and isolates them by user", () => {
    const doc = start("<p><b>Text</b></p>");
    editor.commands.setTextSelection({ from: 1, to: 5 });
    const content = capture(editor)!;
    expect(storeSnippets("a", [{ name: "saved", content }])).toBe(true);
    expect(readSnippets("b")).toEqual([]);
    expect(readSnippets("a")[0].content).toEqual(content);
    expect(
      insertWritingContent(editor, { from: 1, to: 1 }, [
        {
          type: "text",
          text: "test",
          marks: [{ type: "link", attrs: { href: "javascript:void(0)" } }],
        },
      ])
    ).toBe(false);
    expect(editor.state.doc).toBe(doc);
  });
  it("inserts a template without losing surrounding text, then undoes it", () => {
    const doc = start("<p>Left/templateRight</p>");
    expect(insertWritingContent(editor, { from: 5, to: 14 }, makeTemplate("A|B"))).toBe(true);
    expect(editor.state.doc.textContent).toBe("LeftABRight");
    editor.commands.undo();
    expect(editor.state.doc.eq(doc)).toBe(true);
  });
  it("forbids writing in read-only sessions", () => {
    const doc = start("<p>文字A</p>");
    editor.setEditable(false);
    expect(editBlocks(editor, doc, 0, 1, "delete")).toBe(false);
    expect(applyTypography(editor, doc)).toBe(false);
    expect(insertWritingContent(editor, { from: 1, to: 1 }, makeTemplate("Example"))).toBe(false);
    expect(editor.state.doc).toBe(doc);
  });
});
