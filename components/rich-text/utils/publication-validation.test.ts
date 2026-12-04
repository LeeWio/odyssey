import { describe, expect, it } from "vitest";
import { getArticlePublicationProblems } from "./publication-validation";

const plain = JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] });
const image = (alt: string) =>
  JSON.stringify({
    type: "doc",
    content: [{ type: "image", attrs: { src: "/fixture.jpg", alt } }],
  });

describe("article publication validation", () => {
  it("requires alternative text for published images", () => {
    expect(getArticlePublicationProblems(image(""))).toEqual(["missing-alt"]);
    expect(getArticlePublicationProblems(image("A flower"))).toEqual([]);
  });

  it("allows valid documents and reports invalid persisted nodes", () => {
    expect(getArticlePublicationProblems(plain)).toEqual([]);
    const invalid = JSON.stringify({ type: "doc", content: [{ type: "legacyWidget" }] });
    expect(getArticlePublicationProblems(invalid)).toEqual(["invalid-document"]);
  });

  it.each([
    ["https://www.youtube.com/shorts/jNQXAC9IVRw", true],
    ["https://youtu.be/jNQXAC9IVRw?si=share", true],
    ["https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?start=10", true],
    ["https://www.youtube.com/playlist?list=PL_example", true],
    ["https://www.youtube.com/feed/trending", false],
    ["https://www.youtube.com/embed/videoseries", false],
    ["https://youtu.be/incomplete", false],
  ] as const)("checks the publishable player for %s", (src, valid) => {
    const content = JSON.stringify({ type: "doc", content: [{ type: "youtube", attrs: { src } }] });
    expect(getArticlePublicationProblems(content)).toEqual(valid ? [] : ["invalid-youtube"]);
  });

  it("blocks an unfinished image upload placeholder", () => {
    const content = JSON.stringify({ type: "doc", content: [{ type: "imageUpload" }] });
    expect(getArticlePublicationProblems(content)).toEqual(["pending-upload"]);
  });
});
