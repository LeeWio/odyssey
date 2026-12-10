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
import { Details, DetailsContent, DetailsSummary } from "./details";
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

export function createDocumentStarterKit() {
  return StarterKit.configure({
    codeBlock: false,
    bulletList: false,
    heading: false,
    listItem: false,
    orderedList: false,
  });
}

export function createDocumentExtensions() {
  return [
    CalloutSchema,
    HighlightedCodeBlockSchema,
    CodeSnippetSchema,
    CodeBlockTextSchema,
    Details,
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

export function createReadingSchema() {
  return [createDocumentStarterKit(), ...createDocumentExtensions()];
}
