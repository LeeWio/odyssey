import {
  getHierarchicalIndexes,
  TableOfContents as TiptapTableOfContents,
} from "@tiptap/extension-table-of-contents";

export function createTableOfContents() {
  return TiptapTableOfContents.configure({
    anchorTypes: ["heading"],
    getIndex: getHierarchicalIndexes,
    // The mounted outline tracks its scroll root. Tiptap collects the headings.
    scrollParent: undefined,
  });
}
