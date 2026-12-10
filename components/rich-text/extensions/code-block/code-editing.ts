import { Extension } from "@tiptap/core";
import { createCodeEditingPlugin } from "./plugins/code-editing-plugin";
import { createCodeSyntaxPlugin } from "./plugins/code-syntax";

declare module "@tiptap/core" {
  interface Storage {
    codeEditing: { scrolls: Map<string, { x: number; y: number }> };
  }
}
export const CodeEditing = Extension.create({
  name: "codeEditing",
  priority: 1000,
  addStorage: () => ({ scrolls: new Map<string, { x: number; y: number }>() }),
  onDestroy() {
    this.storage.scrolls.clear();
  },
  addProseMirrorPlugins() {
    return [createCodeEditingPlugin(this.editor), createCodeSyntaxPlugin()];
  },
});
