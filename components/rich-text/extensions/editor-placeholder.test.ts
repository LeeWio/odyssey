import { Editor, type AnyExtension } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vitest";
import { CodeBlockTextSchema } from "../code-block/code-block-schema";
import { EditorPlaceholder } from "./editor-placeholder";

function editorWith(content: Record<string, unknown>, extras: AnyExtension[] = []) {
  return new Editor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      ...extras,
      EditorPlaceholder.configure({ placeholder: "Start writing" }),
    ],
    content,
  });
}

function placeholderText(editor: Editor) {
  const placeholders: string[] = [];
  editor.view.dom.querySelectorAll("[data-placeholder]").forEach((node) => {
    placeholders.push(node.getAttribute("data-placeholder") ?? "");
  });
  return placeholders;
}

describe("EditorPlaceholder", () => {
  it("labels only the empty document paragraph", () => {
    const editor = editorWith({ type: "doc", content: [{ type: "paragraph" }] });
    expect(placeholderText(editor)).toEqual(["Start writing"]);
    editor.destroy();
  });

  it("keeps the document prompt on the empty paragraph when a code block is selected", () => {
    const editor = editorWith(
      {
        type: "doc",
        content: [{ type: "codeBlock" }, { type: "paragraph" }],
      },
      [CodeBlockTextSchema]
    );
    editor.commands.setTextSelection(1);
    const labeled = [...editor.view.dom.querySelectorAll("[data-placeholder]")].filter((node) =>
      node.getAttribute("data-placeholder")
    );
    expect(labeled.map((node) => node.getAttribute("data-placeholder"))).toEqual(["Start writing"]);
    expect(labeled.every((node) => node.tagName === "P")).toBe(true);
    editor.destroy();
  });

  it("keeps the prompt on a later empty paragraph after writing starts", () => {
    const editor = editorWith({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
        { type: "paragraph" },
      ],
    });
    editor.commands.setTextSelection(8);
    expect(placeholderText(editor)).toEqual(["Start writing"]);
    editor.destroy();
  });

  it("hides the document prompt inside an empty table cell", () => {
    const editor = editorWith(
      {
        type: "doc",
        content: [
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [
                  { type: "tableHeader", content: [{ type: "paragraph" }] },
                  { type: "tableHeader", content: [{ type: "paragraph" }] },
                ],
              },
              {
                type: "tableRow",
                content: [
                  { type: "tableCell", content: [{ type: "paragraph" }] },
                  { type: "tableCell", content: [{ type: "paragraph" }] },
                ],
              },
            ],
          },
        ],
      },
      [TableKit]
    );
    editor.commands.setTextSelection(3);
    const cell = editor.view.dom.querySelector("td, th");
    expect(cell?.getAttribute("data-placeholder")).toBeNull();
    expect(cell?.querySelector("[data-placeholder]")?.getAttribute("data-placeholder") ?? "").toBe(
      ""
    );
    editor.destroy();
  });
});
