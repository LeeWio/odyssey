import { expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { getSchema } from "@tiptap/core";
import { createConversionExtensions } from "../extensions/conversion-schema";
import { exportDocx, importDocx } from "./docx";

it("exports and reopens UTF-8 headings, marked text, breaks and tables in the shared schema", () => {
  const p = {
    type: "paragraph",
    content: [
      { type: "text", marks: [{ type: "bold" }], text: "A < B & 中文" },
      { type: "hardBreak" },
      { type: "text", text: "next" },
    ],
  };
  const doc = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Chapter" }] },
      p,
      {
        type: "table",
        content: [{ type: "tableRow", content: [{ type: "tableCell", content: [p] }] }],
      },
    ],
  };
  const restored = importDocx(exportDocx(doc));
  expect(restored).toEqual(doc);
  getSchema(createConversionExtensions()).nodeFromJSON(restored).check();
});
it("rejects missing, empty, oversized and malformed Word documents", () => {
  expect(() => importDocx(new Uint8Array())).toThrow();
  for (const xml of ["<broken", "<!DOCTYPE foo><foo/>", "x".repeat(2097153), "<doc/>"]) {
    expect(() => importDocx(zipSync({ "word/document.xml": strToU8(xml) }))).toThrow();
  }
  expect(() => importDocx(exportDocx({ type: "doc", content: [{ type: "paragraph" }] }))).toThrow();
});
