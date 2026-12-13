import { describe, expect, it } from "vitest";
import { createTextDiff, extractDocumentText } from "./text-diff";

describe("text diff", () => {
  it("keeps Latin changes at word granularity", () => {
    expect(createTextDiff("A calm walk", "A quiet walk")).toEqual([
      { kind: "same", text: "A " },
      { kind: "delete", text: "calm" },
      { kind: "insert", text: "quiet" },
      { kind: "same", text: " walk" },
    ]);
  });

  it("splits Chinese changes by character", () => {
    expect(createTextDiff("春日计划", "秋日计划")).toEqual([
      { kind: "delete", text: "春" },
      { kind: "insert", text: "秋" },
      { kind: "same", text: "日计划" },
    ]);
  });

  it("extracts readable text from a JSON document", () => {
    expect(
      extractDocumentText({
        type: "doc",
        content: [
          { type: "heading", content: [{ type: "text", text: "Title" }] },
          { type: "paragraph", content: [{ type: "text", text: "Body" }] },
        ],
      })
    ).toBe("Title\nBody");
  });
});
