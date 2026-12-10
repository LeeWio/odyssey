import { generateHTML, generateJSON, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { expect, it } from "vitest";
import { ImageSchema } from "../schema/image-schema";

const extensions = [StarterKit, ImageSchema];

it("uses the same layout defaults for legacy JSON and plain HTML images", () => {
  const legacy: JSONContent = {
    type: "doc",
    content: [{ type: "image", attrs: { src: "/photo.jpg" } }],
  };

  for (const source of ['<img src="/photo.jpg">', generateHTML(legacy, extensions)]) {
    expect(generateJSON(source, extensions).content?.[0]?.attrs).toMatchObject({
      src: "/photo.jpg",
      alignment: "center",
      widthPercent: 100,
      caption: "",
    });
  }
});

it("preserves image layout and description through HTML serialization", () => {
  const source =
    '<img src="/photo.jpg" alt="Lake" title="Trip" data-alignment="right" data-width-percent="63" data-caption="Field notes">';
  const parsed = generateJSON(source, extensions);

  expect(parsed.content?.[0]?.attrs).toMatchObject({
    src: "/photo.jpg",
    alt: "Lake",
    title: "Trip",
    alignment: "right",
    widthPercent: 65,
    caption: "Field notes",
  });
  expect(generateJSON(generateHTML(parsed, extensions), extensions)).toEqual(parsed);
});
