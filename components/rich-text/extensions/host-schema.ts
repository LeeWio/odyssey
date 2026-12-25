import type { AnyExtension } from "@tiptap/core";
import { CodeSnippet, HighlightedCodeBlock, NativeCodeBlock } from "./code-block/code-block";
import { CodeEditing } from "./code-block/code-editing";
import { createDocumentExtensions } from "./conversion-schema";
import { HeadingAttributes } from "./heading";
import { Image } from "./image/image";
import { ImageUpload } from "./image-upload/image-upload";
import { Attachment } from "./media/attachment";
import { Audio } from "./media/audio";
import { createTableOfContents } from "./table-of-contents";
import { HeroUITaskItem } from "./task-list/task-item";

// HeroUI supplies these five schema nodes through its own StarterKit.
const hostNodes = new Set(["codeBlock", "bulletList", "heading", "listItem", "orderedList"]);

export function createHostExtensions(overrides: AnyExtension[] = []) {
  const views = [
    CodeSnippet,
    HighlightedCodeBlock,
    Image,
    ImageUpload,
    Attachment,
    Audio,
    HeroUITaskItem.configure({
      nested: true,
      a11y: {
        checkboxLabel: (node, checked) =>
          `${checked ? "Mark incomplete" : "Mark complete"}: ${node.textContent || "empty task"}`,
      },
    }),
    ...overrides,
  ];
  const replacements = new Map(views.map((extension) => [extension.name, extension]));
  return [
    ...createDocumentExtensions()
      .filter(({ name }) => !hostNodes.has(name))
      .map((extension) => (replacements.get(extension.name) ?? extension).configure({})),
    NativeCodeBlock.configure({}),
    HeadingAttributes.configure({}),
    // Both code NodeViews use the active file and per-file scroll positions.
    CodeEditing.configure({}),
    createTableOfContents(),
  ];
}
