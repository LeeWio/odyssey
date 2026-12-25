import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { CodeBlock } from "@tiptap/extension-code-block";
import { ReactNodeViewRenderer } from "@tiptap/react";
import {
  HighlightedCodeBlockSchema,
  codeBlockAttributes,
  CodeSnippetSchema,
} from "./schema/code-block-schema";
import { CodeBlockNodeView } from "./views/code-block-node-view";
export const HighlightedCodeBlock = HighlightedCodeBlockSchema.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockNodeView),
});
// The host supplies the codeBlock node. Register its React view after
// EditorContent has mounted, without installing a second node or keymap.
export const NativeCodeBlock = Extension.create({
  name: "nativeCodeView",
  addGlobalAttributes() {
    return [{ types: ["codeBlock"], attributes: codeBlockAttributes() }];
  },
  onCreate({ editor }) {
    const render = ReactNodeViewRenderer(CodeBlockNodeView, { contentDOMElementTag: "pre" });
    editor.registerPlugin(
      new Plugin({
        props: {
          nodeViews: {
            codeBlock(node, view, getPos, decorations, innerDecorations) {
              return render({
                node,
                view,
                getPos,
                decorations,
                innerDecorations,
                editor,
                extension: CodeBlock,
                HTMLAttributes: {},
              });
            },
          },
        },
      })
    );
  },
});
export const CodeSnippet = CodeSnippetSchema.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockNodeView, { contentDOMElementTag: "pre" }),
});
