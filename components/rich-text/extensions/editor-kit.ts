import { PersonalNotes } from "./writing/personal-notes";
import { Extension } from "@tiptap/core";
import { FindAndReplace } from "@tiptap/extension-find-and-replace";
import { Markdown } from "@tiptap/markdown";
import { Callout } from "./callout";
import { Details, DetailsSelectionGuard } from "./details/details";
import { Emoji } from "./emoji/emoji";
import { FileHandler } from "./file-handler";
import { createHostExtensions } from "./host-schema";
import { Columns } from "./multi-column/columns";
import { WritingFolds } from "./writing/fold";
import { TableKit } from "./table/table";

// HeroUI reconciles the initial JSON with schema defaults on mount. Even an
// equivalent replacement adds a history event unless explicitly excluded.
const InitialDocument = Extension.create({
  name: "initialDocument",
  dispatchTransaction({ transaction, next }) {
    if (transaction.docChanged && !this.editor.isInitialized) {
      transaction.setMeta("addToHistory", false);
    }
    next(transaction);
  },
});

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

export function createExtensionKit(options: ExtensionKitOptions = {}) {
  const {
    emojiSuggestion = true,
    fileHandler = true,
    findAndReplace = true,
    markdown = true,
  } = options;
  return [
    ...createHostExtensions([
      Callout,
      Details,
      Columns,
      TableKit,
      ...(emojiSuggestion ? [Emoji] : []),
    ]),
    InitialDocument.configure({}),
    PersonalNotes.configure({}),
    DetailsSelectionGuard.configure({}),
    WritingFolds.configure({}),
    ...(fileHandler ? [FileHandler.configure({})] : []),
    ...(findAndReplace ? [FindAndReplace.configure({ searchDebounceMs: 0 })] : []),
    ...(markdown ? [Markdown.configure({ markedOptions: { gfm: true } })] : []),
  ];
}
