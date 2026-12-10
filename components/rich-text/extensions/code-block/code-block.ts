import { ReactNodeViewRenderer } from "@tiptap/react";
import {
  HighlightedCodeBlockSchema,
  CodeBlockTextSchema,
  CodeSnippetSchema,
} from "./schema/code-block-schema";
import { CodeBlockNodeView } from "./views/code-block-node-view";
export const HighlightedCodeBlock = HighlightedCodeBlockSchema.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockNodeView),
});
export const NativeCodeBlock = CodeBlockTextSchema.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockNodeView, { contentDOMElementTag: "pre" }),
});
export const CodeSnippet = CodeSnippetSchema.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockNodeView, { contentDOMElementTag: "pre" }),
});
