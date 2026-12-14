import { ListBox } from "@heroui/react";
import type { ComponentProps } from "react";

type SuggestionItemProps = ComponentProps<typeof ListBox.Item> & {
  active: boolean;
  onHighlight: () => void;
};

// Tiptap keeps focus in the editor. Use the native item hover state for its keyboard cursor.
export function SuggestionItem({ active, onHighlight, ...props }: SuggestionItemProps) {
  return (
    <ListBox.Item
      {...props}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse" && !active) onHighlight();
      }}
      render={(domProps, { isHovered }) => {
        const hovered = active || isHovered || undefined;
        if ("href" in domProps) return <a {...domProps} data-hovered={hovered} />;
        return <div {...domProps} data-hovered={hovered} />;
      }}
    />
  );
}
