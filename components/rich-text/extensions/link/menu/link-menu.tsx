import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { useCallback, useState } from "react";
import { LinkMenuEdit } from "./link-menu-edit";
import { LinkMenuPreview } from "./link-menu-preview";
import { BubbleMenu } from "../../../menus/bubble-menu";

export function LinkMenu() {
  const { editor, isReadOnly } = useRichTextEditor();

  const [mode, setMode] = useState<"preview" | "edit">("preview");

  const shouldShow = useCallback(() => {
    if (!editor || isReadOnly || !editor.isEditable) return false;
    return editor.isActive("link");
  }, [editor, isReadOnly]);

  const handleEdit = () => setMode("edit");
  const handleCancel = () => setMode("preview");

  return (
    <BubbleMenu
      pluginKey="link-menu"
      shouldShow={shouldShow}
      options={{
        onHide: () => setMode("preview"),
      }}
    >
      {mode === "preview" ? (
        <LinkMenuPreview onEdit={handleEdit} />
      ) : (
        <div className="flex w-76 max-w-[calc(100dvw-2rem)] flex-col gap-3">
          <LinkMenuEdit onCancel={handleCancel} />
        </div>
      )}
    </BubbleMenu>
  );
}
