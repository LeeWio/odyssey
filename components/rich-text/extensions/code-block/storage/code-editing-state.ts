import { PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

export const codeFilesKey = new PluginKey<{
  active: Map<string, string>;
  cursors: Map<string, { anchor: number; head: number }>;
}>("code-files");
export const codeSettingsButtons = new WeakMap<EditorView, HTMLButtonElement>();
export const deferredCodeSelection = new WeakMap<EditorView, string>();
export const newCodeId = () => `code-${crypto.randomUUID()}`;
