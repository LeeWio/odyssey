import { createEqualColumnWidths } from "../extensions/multi-column/utils/column-widths";
import { toast } from "@heroui/react";
import { closeHistory } from "@tiptap/pm/history";
import {
  discardPendingImageFile,
  stashPendingImageFile,
} from "../extensions/image-upload/storage/pending-files";
import { ACCEPTED_IMAGE_TYPES, validateMediaFile } from "../extensions/media/storage/media-upload";
import type { Editor, Range, JSONContent } from "@tiptap/core";

export const samples = {
  mermaid: "flowchart LR\n  A[Start] --> B[Review]\n  B --> C[Publish]",
  chart: 'pie\n  "A" : 60\n  "B" : 40',
  timeline: "timeline\n  2025 : Research\n  2026 : Release",
  "file-tree": "project/\n├── src/\n│   └── index.ts\n└── README.md",
} as const;

export function templateBlock(id: keyof typeof samples | "code-tabs"): JSONContent {
  if (id === "code-tabs")
    return {
      type: "highlightedCodeBlock",
      attrs: { chrome: "segment", frame: "inset" },
      content: ["javascript", "typescript"].map((language) => ({
        type: "codeSnippet",
        attrs: { language },
        content: [
          {
            type: "text",
            text: language === "javascript" ? "const value = 1;" : "const value: number = 1;",
          },
        ],
      })),
    };
  return {
    type: "codeBlock",
    attrs: { language: id === "file-tree" ? null : "mermaid", showLineNumbers: false },
    content: [{ type: "text", text: samples[id] }],
  };
}
// Keep the slash text until the entire selection has passed validation.
export function chooseGallery(editor: Editor, range: Range, error: string, invalid: string) {
  const { doc, selection } = editor.state;
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = [...ACCEPTED_IMAGE_TYPES].join(",");
  picker.multiple = true;
  picker.onchange = () => {
    const files = Array.from(picker.files ?? []);
    if (!files.length || editor.isDestroyed) return;
    if (
      files.length < 2 ||
      files.length > 12 ||
      files.some((file) => validateMediaFile(file, "image"))
    ) {
      toast.warning(invalid);
      return;
    }
    if (
      !editor.isEditable ||
      editor.view.composing ||
      editor.state.doc !== doc ||
      !selection.eq(editor.state.selection)
    ) {
      toast.warning(error);
      return;
    }
    const keys = files.map((file) => stashPendingImageFile(editor, file));
    try {
      const { schema } = editor;
      const rows = [];
      for (let i = 0; i < keys.length;) {
        const width = keys.length - i === 4 ? 2 : Math.min(3, keys.length - i);
        const columns = keys
          .slice(i, i + width)
          .map((fileKey) =>
            schema.nodes.column.createChecked(null, schema.nodes.imageUpload.create({ fileKey }))
          );
        rows.push(
          schema.nodes.columns.createChecked({ widths: createEqualColumnWidths(width) }, columns)
        );
        i += width;
      }
      const tr = closeHistory(editor.state.tr).replaceWith(range.from, range.to, rows);
      tr.doc.check();
      if (!tr.docChanged) throw new Error();
      editor.view.dispatch(tr.scrollIntoView());
      editor.commands.focus();
    } catch {
      keys.forEach((key) => discardPendingImageFile(editor, key));
      toast.warning(error);
    }
  };
  picker.click();
}
