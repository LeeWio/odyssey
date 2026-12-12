"use client";

import { TextOutdent } from "@/components/icons/gravity";
import { Segment } from "@heroui-pro/react";
import {
  RichTextEditor,
  useRichTextEditor,
  useRichTextEditorState,
} from "@heroui-pro/react/rich-text-editor";
import { NodeSelection } from "@tiptap/pm/state";
import { useLocale, useTranslations } from "next-intl";
import { selectedCallout, setCallout, unwrapCallout } from "../commands/callout-actions";
import { CALLOUT_KINDS, calloutKind } from "../utils/callout-attributes";
import { HIGHLIGHTED_CODE_BLOCK } from "../../code-block/schema/code-block-schema";
import { BubbleMenu } from "../../../menus/bubble-menu";
import type { ShouldShowProps } from "../../../menus/types";

function shouldShow({ editor, element, state, view }: ShouldShowProps) {
  if (
    !editor.isEditable ||
    view.dragging ||
    !(view.hasFocus() || element.contains(document.activeElement))
  )
    return false;
  const { selection } = state;
  if (selection instanceof NodeSelection) return selection.node.type.name === "callout";
  return (
    selection.empty &&
    Boolean(selectedCallout(selection)) &&
    !["link", "codeBlock", HIGHLIGHTED_CODE_BLOCK, "detailsSummary", "table"].some((type) =>
      editor.isActive(type)
    )
  );
}

export function CalloutMenu() {
  const t = useTranslations("EditorDraft");
  const locale = useLocale();
  const { editor } = useRichTextEditor();
  const kind = useRichTextEditorState(({ editor }) => {
    const target = selectedCallout(editor.state.selection);
    return target ? calloutKind(target.node.attrs.kind) : null;
  });
  if (!editor) return null;

  return (
    <BubbleMenu
      pluginKey="callout-menu"
      toolbarProps={{ "aria-label": t("callout") }}
      shouldShow={shouldShow}
      getReferencedVirtualElement={() => {
        const target = selectedCallout(editor.state.selection);
        const dom = target && editor.view.nodeDOM(target.pos);
        return dom instanceof HTMLElement
          ? dom.querySelector<HTMLElement>(":scope > [data-callout-label]")
          : null;
      }}
      options={{
        placement: "right",
        offset: 8,
        flip: { fallbackPlacements: ["top-start", "bottom-start"] },
        shift: { padding: 8 },
      }}
    >
      <Segment
        aria-label={t("callout")}
        selectedKey={kind}
        size="sm"
        onSelectionChange={(key) => {
          if (selectedCallout(editor.state.selection)) setCallout(editor, calloutKind(key), locale);
        }}
      >
        {CALLOUT_KINDS.map((item) => (
          <Segment.Item id={item} key={item}>
            {t(item)}
          </Segment.Item>
        ))}
      </Segment>
      <RichTextEditor.CommandButton
        aria-label={t("removeCallout")}
        tooltip={t("removeCallout")}
        onCommand={unwrapCallout}
      >
        <TextOutdent aria-hidden="true" />
      </RichTextEditor.CommandButton>
    </BubbleMenu>
  );
}
