import { RichTextEditor, useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { memo } from "react";

import { WritingTools } from "./extensions/writing/components/writing-tools";
import { useWritingModes } from "./extensions/writing/hooks/use-writing-modes";
import { EditorFooter } from "./editor-footer";
import { MediaInsertDialog } from "./extensions/media/components/media-insert-dialog";
import { RichTextTableOfContents } from "./extensions/table-of-contents/components/floating-outline";
import { EditorOutlineMenu } from "./extensions/table-of-contents/menu/editor-outline-menu";
import { TableFeedback } from "./extensions/table/components/table-feedback";
import { TableResizeFeedback } from "./extensions/table/components/table-resize-feedback";
import { EditorMenus } from "./menus/editor-menus";
import { FixedToolbar } from "./toolbar/fixed-toolbar";
import { SuggestionToolbar } from "./toolbar/suggestion-toolbar";

export const EditorShell = memo(function EditorShell({
  showTableOfContents,
}: {
  showTableOfContents: boolean;
}) {
  const { isReadOnly, editor } = useRichTextEditor();
  const modes = useWritingModes(isReadOnly ? null : editor);

  return (
    <RichTextEditor.Shell className="flex-1">
      {!isReadOnly && (
        <>
          <FixedToolbar dim={modes.dim} />
          <EditorMenus focused={modes.focus} />
          <MediaInsertDialog />
        </>
      )}
      <RichTextEditor.Content
        className={
          modes.center && !isReadOnly
            ? "touch-pan-y overscroll-contain [&_.tiptap]:py-(--writing-center)"
            : "touch-pan-y overscroll-contain"
        }
      />
      {isReadOnly ? (
        showTableOfContents && (
          <RichTextTableOfContents
            maxHeadingLevel={2}
            position="container"
            scrollMode="editor"
            triggerMode="press"
            updateLocationHash={false}
          />
        )
      ) : (
        <>
          <SuggestionToolbar />
          <TableFeedback />
          <TableResizeFeedback />
          <EditorFooter>
            <WritingTools modes={modes} />
            {showTableOfContents && <EditorOutlineMenu />}
          </EditorFooter>
        </>
      )}
    </RichTextEditor.Shell>
  );
});
