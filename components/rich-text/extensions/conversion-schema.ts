import { ReferenceAnchors } from "./writing/references";
import { BulletList, ListItem, OrderedList, TaskItem, TaskList } from "@tiptap/extension-list";
import StarterKit from "@tiptap/starter-kit";
import {
  HighlightedCodeBlockSchema,
  CodeSnippetSchema,
  CodeBlockTextSchema,
} from "./code-block/schema/code-block-schema";
import { CalloutSchema } from "./callout/schema/callout-schema";
import { Heading } from "./heading";
import { ImageSchema } from "./image/schema/image-schema";
import { ImageUploadSchema } from "./image-upload/schema/image-upload-schema";
import { AudioSchema } from "./media/schema/audio-schema";
import { AttachmentSchema } from "./media/schema/attachment-schema";
import { Youtube } from "./media/youtube";
import { Mathematics } from "./mathematics";
import { DetailsSchema, DetailsContent, DetailsSummary } from "./details/schema/details-schema";
import { EmojiBase } from "./emoji/schema/emoji-base";
import { ColumnsSchema } from "./multi-column/schema/columns-schema";
import { Column } from "./multi-column/column";
import { Indent } from "./indent";
import { Mention } from "./mention";
import { Subscript } from "./subscript";
import { Superscript } from "./superscript";
import { TextAlign } from "./text-align";
import { TableSchemaKit } from "./table/schema/table-schema";
import { TextStyleKit } from "./text-style-kit";
import { Typography } from "./typography";

/**
 * StarterKit owns the document node and the basic text behavior. These nodes
 * are replaced below so custom serialization remains the single source of
 * truth for imports, exports, and static article rendering.
 */
export function createDocumentStarterKit() {
  return StarterKit.configure({
    codeBlock: false,
    bulletList: false,
    heading: false,
    listItem: false,
    orderedList: false,
  });
}

/**
 * Pure schema extensions used by conversion and static rendering. This file
 * intentionally does not import the interactive extension index, React
 * NodeViews, menus, or editor-only plugins.
 */
export function createDocumentExtensions() {
  return [
    ReferenceAnchors,
    CalloutSchema,
    HighlightedCodeBlockSchema,
    CodeSnippetSchema,
    CodeBlockTextSchema,
    DetailsSchema,
    DetailsSummary,
    DetailsContent,
    EmojiBase,
    ImageSchema,
    ImageUploadSchema,
    AudioSchema,
    AttachmentSchema,
    Youtube,
    Mathematics,
    Mention,
    Typography,
    BulletList,
    OrderedList,
    ListItem,
    TaskList,
    TaskItem.configure({ nested: true }),
    Subscript,
    Superscript,
    TextAlign,
    TextStyleKit,
    Indent,
    Column,
    ColumnsSchema,
    Heading,
    TableSchemaKit,
  ];
}

/** Build a fresh conversion kit so mutable Tiptap extension state is isolated. */
export function createConversionExtensions() {
  return [
    createDocumentStarterKit(),
    ...createDocumentExtensions().map((extension) => extension.configure({})),
  ];
}

export function createReadingSchema() {
  return [createDocumentStarterKit(), ...createDocumentExtensions()];
}
