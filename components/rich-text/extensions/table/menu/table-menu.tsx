"use client";

import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import type { Editor } from "@tiptap/core";
import { useCallback, useState } from "react";
import type { MenuTarget } from "../utils/table-target";
import { TableColumnWidthDialog } from "./table-column-width-dialog";
import { TableControls } from "./table-controls";

function EditableTableMenu({ editor }: { editor: Editor }) {
  const [session, setSession] = useState<{
    id: number;
    target: MenuTarget;
    isOpen: boolean;
  } | null>(null);
  const close = useCallback(
    () => setSession((current) => (current ? { ...current, isOpen: false } : null)),
    []
  );
  if (editor.isDestroyed) return null;
  return (
    <>
      {!session?.isOpen && (
        <TableControls
          editor={editor}
          onEditWidth={(target) =>
            setSession((current) => ({ id: (current?.id ?? 0) + 1, target, isOpen: true }))
          }
        />
      )}
      {session && (
        <TableColumnWidthDialog
          key={session.id}
          editor={editor}
          target={session.target}
          isOpen={session.isOpen}
          onClose={close}
        />
      )}
    </>
  );
}

export function TableMenu() {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  return editor && !editor.isDestroyed && !isDisabled && !isReadOnly ? (
    <EditableTableMenu editor={editor} />
  ) : null;
}
