import { describe, expect, it } from "vitest";
import { compareBlocks, createTextDiff, extractDocumentText } from "./text-diff";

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

it("keeps distant edits in a long CJK paragraph local", () => {
  const text = "春".repeat(5000);
  const changes = createTextDiff("甲" + text + "秋", "乙" + text + "冬");
  expect(changes.filter((p) => p.kind === "same")).toEqual([{ kind: "same", text }]);
});
it("preserves both versions when paragraphs move or a change exceeds the budget", () => {
  const a = "a\nb\n" + "春".repeat(3000),
    b = "b\na\n" + "秋".repeat(3000);
  const delta = createTextDiff(a, b);
  expect(
    delta
      .filter((x) => x.kind !== "insert")
      .map((x) => x.text)
      .join("")
  ).toBe(a);
  expect(
    delta
      .filter((x) => x.kind !== "delete")
      .map((x) => x.text)
      .join("")
  ).toBe(b);
});
it("distinguishes image-only draft changes", () => {
  const image = (src: string) =>
    extractDocumentText({ type: "doc", content: [{ type: "image", attrs: { src } }] });
  expect(image("/a")).not.toEqual(image("/b"));
});

it("identifies moved paragraphs and formatting changes without counting shifted indexes", () => {
  const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
  const old = { type: "doc", content: [p("Alpha"), p("Beta"), p("Gamma")] };
  const formatted = {
    type: "paragraph",
    content: [{ type: "text", text: "Gamma", marks: [{ type: "bold" }] }],
  };
  expect(compareBlocks(old, { type: "doc", content: [p("Intro"), ...old.content] })).toEqual([]);
  const diff = compareBlocks(old, { type: "doc", content: [p("Beta"), p("Alpha"), formatted] });
  expect(diff.filter((d) => d.kind === "moved")).toHaveLength(1);
  expect(diff).toContainEqual({ kind: "formatted", from: 3, to: 3, label: "Gamma" });
});
