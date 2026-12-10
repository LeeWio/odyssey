import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Image } from "../image";
import {
  beginImageReplacement,
  finishImageReplacement,
  selectedImageIsReplacing,
} from "../plugins/image-replacement";

let editor: Editor;
beforeEach(() => {
  editor = new Editor({
    extensions: [StarterKit, Image],
    content: '<img src="/same.jpg" alt="First"><img src="/same.jpg" alt="Second"><p></p>',
  });
  editor.commands.setNodeSelection(0);
});
afterEach(() => editor.destroy());

it("discards a response for a deleted image even if a duplicate occupies its position", () => {
  const target = beginImageReplacement(editor)!;
  editor.commands.deleteSelection();
  finishImageReplacement(editor, target, "/late.jpg");
  expect(editor.state.doc.firstChild?.attrs).toMatchObject({ src: "/same.jpg", alt: "Second" });
  editor.commands.undo();
  expect(editor.state.doc.firstChild?.attrs).toMatchObject({ src: "/same.jpg", alt: "First" });
  expect(selectedImageIsReplacing(editor.state)).toBe(false);
});

it("tracks independent replacements and keeps caption edits when they resolve out of order", () => {
  const first = beginImageReplacement(editor)!;
  expect(beginImageReplacement(editor)).toBeNull();
  editor.view.dispatch(editor.state.tr.setNodeAttribute(0, "caption", "Edited during upload"));
  editor.commands.setNodeSelection(1);
  const second = beginImageReplacement(editor)!;
  finishImageReplacement(editor, second, "/two.jpg");
  finishImageReplacement(editor, first, "/one.jpg");
  expect(editor.state.doc.child(0).attrs).toMatchObject({
    src: "/one.jpg",
    caption: "Edited during upload",
  });
  expect(editor.state.doc.child(1).attrs.src).toBe("/two.jpg");
  expect(editor.state.selection.from).toBe(1);
});

it("releases a failed or cancelled replacement so the same image can be retried", () => {
  const target = beginImageReplacement(editor)!;
  finishImageReplacement(editor, target);
  expect(selectedImageIsReplacing(editor.state)).toBe(false);
  expect(beginImageReplacement(editor)).not.toBeNull();
  expect(editor.state.doc.firstChild?.attrs.src).toBe("/same.jpg");
});
