import { generateHTML, generateJSON, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { createConversionExtensions } from "@/components/rich-text/extensions/conversion-schema";
import { HeadingAttributes } from "@/components/rich-text/extensions/heading";
import StarterKit from "@tiptap/starter-kit";
import { Editor } from "@tiptap/core";
import { normalizeRichTextDocument } from "@/components/rich-text/utils/document-normalizer";

describe("heading extension", () => {
  it("adds table-of-contents attributes without replacing HeroUI's heading node", () => {
    const editor = new Editor({
      extensions: [StarterKit.configure({ link: false, underline: false }), HeadingAttributes],
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2, id: "intro", "data-toc-id": "intro" },
            content: [{ type: "text", text: "Intro" }],
          },
        ],
      },
    });

    expect(editor.getHTML()).toContain('<h2 id="intro" data-toc-id="intro">Intro</h2>');
    expect(editor.getJSON().content?.[0]?.attrs).toMatchObject({
      id: "intro",
      "data-toc-id": "intro",
    });

    editor.destroy();
  });

  it("renders supported levels with a style hook", () => {
    const document: JSONContent = {
      type: "doc",
      content: [1, 2, 3].map((level) => ({
        type: "heading",
        attrs: { level },
        content: [{ type: "text", text: `Level ${level}` }],
      })),
    };

    const html = generateHTML(document, createConversionExtensions());

    expect(html).toContain("<h1>Level 1</h1>");
    expect(html).toContain("<h2>Level 2</h2>");
    expect(html).toContain("<h3>Level 3</h3>");
  });

  it("renders an unsupported level as the first supported heading", () => {
    const html = generateHTML(
      {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 5 },
            content: [{ type: "text", text: "Too deep" }],
          },
        ],
      },
      createConversionExtensions()
    );

    expect(html).toContain("<h1>Too deep</h1>");
    expect(html).not.toContain("<h5");
  });

  it("stores an unsupported level as the first supported level", () => {
    const normalized = normalizeRichTextDocument({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 4 }, content: [{ type: "text", text: "Deep" }] },
      ],
    });

    expect(normalized.content?.[0]?.attrs?.level).toBe(1);

    const roundTripped = generateJSON(
      generateHTML(normalized, createConversionExtensions()),
      createConversionExtensions()
    );
    expect(roundTripped.content?.[0]?.attrs?.level).toBe(1);
  });

  it("persists deterministic, duplicate-safe table-of-contents anchors", () => {
    const normalized = normalizeRichTextDocument({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Intro" }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Intro" }] },
      ],
    });

    expect(normalized.content?.map((node) => node.attrs?.["data-toc-id"])).toEqual([
      "intro",
      "intro-2",
    ]);
    expect(normalized.content?.map((node) => node.attrs?.id)).toEqual(["intro", "intro-2"]);
  });

  it("reserves published heading IDs before allocating same-title anchors", () => {
    const heading = (text: string, id?: string) => ({
      type: "heading",
      attrs: { level: 2, "data-toc-id": id },
      content: [{ type: "text", text }],
    });
    const input = {
      type: "doc",
      content: [
        heading("同名"),
        heading("同名", "同名"),
        heading("已改名", "同名-2"),
        heading("同名", "同名"),
      ],
    };
    const document = normalizeRichTextDocument(input);
    expect(document.content?.map((heading) => heading.attrs?.id)).toEqual([
      "同名-3",
      "同名",
      "同名-2",
      "同名-4",
    ]);
    expect(normalizeRichTextDocument(document)).toEqual(document);
  });
});
