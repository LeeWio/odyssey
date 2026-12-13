import {
  Attachment,
  Audio,
  Columns,
  DetailsKit,
  Emoji,
  Image,
  ImageUpload,
  MotionKit,
  TableKit,
  createTableOfContents,
} from ".";
import { Callout } from "./callout";
import { FileHandler } from "./file-handler";
import type { AnyExtension } from "@tiptap/core";
import { FindAndReplace } from "@tiptap/extension-find-and-replace";
import { Markdown } from "@tiptap/markdown";
import { CodeEditing, CodeSnippet, HighlightedCodeBlock, NativeCodeBlock } from "./code-block";

import { createDocumentExtensions, createDocumentStarterKit } from "./reading-schema";
import { HeadingAttributes } from "./heading";
import { HeroUITaskItem } from "./task-list/task-item";

/**
 * HeroUI Pro's RichTextEditor supplies these nodes through its built-in
 * StarterKit. Registering another copy changes schema ownership and makes
 * Tiptap warn about duplicate extension names.
 */
const HEROUI_EDITOR_NODE_NAMES = new Set(["bulletList", "heading", "listItem", "orderedList"]);

export interface ExtensionKitOptions {
  /** Inline emoji suggestion picker. Default true for the editor. */
  emojiSuggestion?: boolean;
  /** Drag/drop and paste file handler. Default true for the editor. */
  fileHandler?: boolean;
  /** Find-and-replace plugin. Default true for the editor. */
  findAndReplace?: boolean;
  /** Markdown import/export extension. Default true for the editor. */
  markdown?: boolean;
}

/**
 * Extensions appended to HeroUI Pro's RichTextEditor.
 * The host owns the StarterKit nodes. Turn off edit-only plugins for read surfaces.
 */
export function createExtensionKit(options: ExtensionKitOptions = {}) {
  const {
    emojiSuggestion = true,
    fileHandler = true,
    findAndReplace = true,
    markdown = true,
  } = options;

  // Interactive extensions extend the same node definitions used by SSR.
  const interactiveExtensions: AnyExtension[] = [
    Callout,
    HighlightedCodeBlock,
    NativeCodeBlock,
    CodeSnippet,
    Image,
    ImageUpload,
    Audio,
    Attachment,
    Columns,
    TableKit,
    HeroUITaskItem.configure({
      nested: true,
      a11y: {
        checkboxLabel: (node, checked) =>
          `${checked ? "Mark incomplete" : "Mark complete"}: ${node.textContent || "empty task"}`,
      },
    }),
    ...(emojiSuggestion ? [Emoji] : []),
  ];
  const replacements = new Map(
    interactiveExtensions.map((extension) => [extension.name, extension])
  );
  const schema = createDocumentExtensions()
    .filter((extension) => !HEROUI_EDITOR_NODE_NAMES.has(extension.name))
    .map((extension) => (replacements.get(extension.name) ?? extension).configure({}));

  return [
    ...schema,
    HeadingAttributes,
    CodeEditing.configure({}),
    ...DetailsKit.filter((extension) => !schema.some(({ name }) => name === extension.name)).map(
      (extension) => extension.configure({})
    ),
    ...(fileHandler ? [FileHandler.configure({})] : []),
    ...(findAndReplace ? [FindAndReplace.configure({ searchDebounceMs: 0 })] : []),
    ...(markdown ? [Markdown.configure({ markedOptions: { gfm: true } })] : []),
    createTableOfContents(),
  ];
}

/** Default options for read-only surfaces (schema shared, edit plugins off). */
export const READER_EXTENSION_KIT_OPTIONS: ExtensionKitOptions = {
  emojiSuggestion: false,
  fileHandler: false,
  findAndReplace: false,
  markdown: false,
};

/**
 * Build a fresh read-oriented kit. Never reuse the returned array across
 * editor instances — TipTap extensions hold per-editor state.
 */
export function createReaderExtensionKit(options: ExtensionKitOptions = {}) {
  const extensions = createExtensionKit({
    ...READER_EXTENSION_KIT_OPTIONS,
    ...options,
  });

  return [...extensions, MotionKit];
}

/**
 * Extensions used by non-editor content conversion helpers.
 * RichTextEditor injects these base extensions itself at runtime.
 */
export function createConversionExtensions() {
  return [createDocumentStarterKit(), ...createDocumentExtensions()];
}
