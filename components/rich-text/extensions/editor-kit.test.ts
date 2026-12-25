import { Editor, generateHTML, generateJSON, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { EmojiSuggestionPluginKey } from "@tiptap/extension-emoji";
import { columnResizingPluginKey } from "@tiptap/pm/tables";
import { describe, expect, it } from "vitest";
import { createExtensionKit } from "./editor-kit";
import { createReaderExtensionKit as createReaderKit } from "./reader-kit";
import { createConversionExtensions } from "./conversion-schema";

describe("conversion extensions", () => {
  it("round-trips link and underline marks through the shared schema", () => {
    const document: JSONContent = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "linked",
              marks: [{ type: "link", attrs: { href: "https://example.com" } }],
            },
            {
              type: "text",
              text: " and underlined",
              marks: [{ type: "underline" }],
            },
          ],
        },
      ],
    };
    const extensions = createConversionExtensions();

    const html = generateHTML(document, extensions);
    const roundTripped = generateJSON(html, extensions);

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain("<u> and underlined</u>");
    expect(roundTripped.content?.[0]?.content?.[0]?.marks?.[0]?.type).toBe("link");
    expect(roundTripped.content?.[0]?.content?.[1]?.marks?.[0]?.type).toBe("underline");
  });
});

describe("shared extension kit", () => {
  it("leaves HeroUI StarterKit node ownership to the editor host", () => {
    const names = createExtensionKit().map((ext) => ext.name);

    expect(names).toContain("headingAttributes");
    expect(names).not.toEqual(
      expect.arrayContaining(["bulletList", "heading", "listItem", "orderedList"])
    );
  });

  it("includes edit-only plugins by default", () => {
    const names = createExtensionKit().map((ext) => ext.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "emoji",
        "findAndReplace",
        "markdown",
        "image",
        "Mathematics",
        "fileHandler",
      ])
    );
  });

  it("lets readers omit edit-only plugins while keeping schema nodes", () => {
    const names = createReaderKit().map((ext) => ext.name);

    expect(names).toEqual(
      expect.arrayContaining(["emoji", "image", "Mathematics", "audio", "attachment"])
    );
    expect(names).not.toContain("findAndReplace");
    expect(names).not.toContain("markdown");
    expect(names).not.toContain("fileHandler");
    expect(names).toContain("motionKit");
    expect(createExtensionKit().map((ext) => ext.name)).not.toContain("motionKit");
  });

  it("returns distinct configured plugin instances per call", () => {
    const first = createExtensionKit();
    const second = createExtensionKit();

    expect(first).not.toBe(second);

    const firstFind = first.find((ext) => ext.name === "findAndReplace");
    const secondFind = second.find((ext) => ext.name === "findAndReplace");
    expect(firstFind).toBeDefined();
    expect(secondFind).toBeDefined();
    expect(firstFind).not.toBe(secondFind);
  });

  it("returns distinct schema extension instances for each conversion", () => {
    const first = createConversionExtensions();
    const second = createConversionExtensions();

    expect(first).not.toBe(second);
    expect(first.find((extension) => extension.name === "callout")).not.toBe(
      second.find((extension) => extension.name === "callout")
    );
    expect(first.find((extension) => extension.name === "tableKit")).not.toBe(
      second.find((extension) => extension.name === "tableKit")
    );
  });
});

it("preserves the writer schema in a reader without registering editing plugins", () => {
  const host = () => StarterKit.configure({ heading: { levels: [1, 2, 3] } });
  const writer = new Editor({ extensions: [host(), ...createExtensionKit()] });
  const reader = new Editor({
    editable: false,
    extensions: [host(), ...createReaderKit()],
  });
  try {
    for (const editor of [reader, writer]) {
      const names = editor.extensionManager.extensions.map((ext) => ext.name);
      expect(new Set(names).size).toBe(names.length);
      expect(editor.schema.nodes.codeBlock.spec.attrs).toMatchObject({
        fileName: { default: null },
        showLineNumbers: { default: true },
      });
    }
    expect(Object.keys(reader.schema.nodes).sort()).toEqual(
      Object.keys(writer.schema.nodes).sort()
    );
    expect(Object.keys(reader.schema.marks).sort()).toEqual(
      Object.keys(writer.schema.marks).sort()
    );
    for (const [name, node] of Object.entries(writer.schema.nodes)) {
      expect(reader.schema.nodes[name].spec.attrs).toEqual(node.spec.attrs);
      expect(reader.schema.nodes[name].spec.content).toEqual(node.spec.content);
    }
    for (const key of [columnResizingPluginKey, EmojiSuggestionPluginKey]) {
      expect(key.get(writer.state)).toBeDefined();
      expect(key.get(reader.state)).toBeUndefined();
    }
  } finally {
    reader.destroy();
    writer.destroy();
  }
});
