import { copySlice } from "../../../utils/copy-slice";
import { Button, toast } from "@heroui/react";
import { useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { Grip } from "@/components/icons/gravity";
import {
  blocksOf,
  boundary,
  editBlocks,
  selectedBlocks,
  shiftSection,
  type Action,
} from "../commands/blocks";
import { folds, toggleFold } from "../fold";
import { hasPendingMediaUploads } from "../../../utils/document-normalizer";

export function Organizer({
  editor,
  outline,
  finish,
}: {
  editor: Editor;
  outline: boolean;
  finish: () => void;
}) {
  const t = useTranslations("EditorDraft.writing");
  const [doc] = useState(() => editor.state.doc);
  const blocks = useMemo(() => blocksOf(doc), [doc]);
  const collapsed = useRichTextEditorState(({ editor }) => folds.getState(editor.state), Object.is);
  const [range, setRange] = useState(() => {
    const { first, last } = selectedBlocks(editor);
    const current = blocks.findLastIndex((item, i) => i <= first && item.level > 0);
    const anchor = current < 0 ? blocks.findIndex((item) => item.level > 0) : current;
    return outline ? { first: anchor, last: anchor } : { first, last };
  });
  const drag = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [extend, setExtend] = useState(false);
  const [error, setError] = useState(false);
  const { first, last } = range;
  const selected = blocks[first];
  if (!selected) return <p className="text-muted text-sm">{t("noHeadings")}</p>;
  const end = outline ? selected.end : last + 1;
  const up = outline ? shiftSection(blocks, first, -1) : first - 1;
  const down = outline ? shiftSection(blocks, first, 1) : end + 1;
  const folded = collapsed?.find(selected.pos, selected.pos, (spec) => spec.heading).length;
  const pending =
    !outline && blocks.slice(first, end).some(({ node }) => hasPendingMediaUploads(node.toJSON()));
  const editable =
    outline ||
    blocks.slice(first, end).every(({ node }) => ["paragraph", "heading"].includes(node.type.name));
  function run(action: Action, source = first, stop = end) {
    if (editBlocks(editor, doc, source, stop, action)) finish();
    else setError(true);
  }
  const select = (index: number, shift: boolean) => {
    setError(false);
    if (outline || (!extend && !shift)) setRange({ first: index, last: index });
    else setRange({ first: Math.min(first, index), last: Math.max(first, index) });
    setExtend(false);
  };
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <p className="text-muted text-sm">{t(outline ? "outlineHint" : "blocksHint")}</p>
      <div className="flex max-h-[min(36dvh,22rem)] flex-col gap-1 overflow-y-auto overscroll-contain px-1 py-1">
        {blocks.map(({ node, pos, level }, i) => {
          if (outline && !level) return null;
          const label =
            node.textContent.trim().slice(0, 90) ||
            node.attrs.alt ||
            node.attrs.title ||
            node.attrs.fileName ||
            (node.type.name === "paragraph" ? t("blank") : node.type.name);
          const active = outline ? i === first : i >= first && i <= last;
          return (
            <div
              key={pos}
              className={over === i ? "outline-accent shrink-0 outline-2" : "shrink-0"}
              draggable={outline}
              onDragStart={(event) => {
                drag.current = i;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", String(i));
              }}
              onDragOver={(event) => {
                if (drag.current !== null) {
                  event.preventDefault();
                  setOver(i);
                }
              }}
              onDragEnd={() => {
                drag.current = null;
                setOver(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                const source = drag.current;
                drag.current = null;
                setOver(null);
                if (source === null || source === i || !outline) return;
                const target = blocks[i];
                if (
                  target.level !== blocks[source].level ||
                  (i > source && i < blocks[source].end) ||
                  (source > i && source < target.end)
                ) {
                  setError(true);
                  return;
                }
                run({ move: i > source ? target.end : i }, source, blocks[source].end);
              }}
            >
              <Button
                fullWidth
                size="sm"
                className="justify-start pointer-coarse:min-h-11"
                variant={active ? "secondary" : "ghost"}
                aria-pressed={active}
                onPress={(event) => select(i, event.shiftKey)}
              >
                {outline ? (
                  <Grip aria-hidden className="size-4 shrink-0" />
                ) : (
                  <span className="w-6 shrink-0 text-start tabular-nums">{i + 1}</span>
                )}
                {level > 0 && (
                  <span
                    className={
                      outline && level === 3 ? "ms-6" : outline && level === 2 ? "ms-3" : ""
                    }
                  >
                    H{level}
                  </span>
                )}
                <span className="truncate">{label}</span>
              </Button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!outline && (
          <Button
            size="sm"
            variant={extend ? "primary" : "secondary"}
            aria-pressed={extend}
            onPress={() => setExtend(!extend)}
          >
            {t(extend ? "chooseEnd" : "extend", { count: last - first + 1 })}
          </Button>
        )}
        <Button size="sm" variant="secondary" isDisabled={up < 0} onPress={() => run({ move: up })}>
          {t("up")}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isDisabled={down < 0 || down > blocks.length}
          onPress={() => run({ move: down })}
        >
          {t("down")}
        </Button>
        {outline ? (
          <Button
            size="sm"
            variant="secondary"
            isDisabled={end === first + 1}
            onPress={() => {
              if (editor.state.doc !== doc) {
                setError(true);
                return;
              }
              toggleFold(editor, selected.pos);
              finish();
            }}
          >
            {t(folded ? "expand" : "collapse")}
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              variant="secondary"
              isDisabled={pending}
              onPress={() => run("duplicate")}
            >
              {t("duplicate")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              isDisabled={pending}
              onPress={async () => {
                if (editor.isDestroyed || editor.state.doc !== doc) return;
                const success = await copySlice(
                  editor,
                  doc.slice(selected.pos, boundary(doc, blocks, end))
                );
                if (success) toast.success(t("copied"));
                else toast.danger(t("copyError"));
              }}
            >
              {t("copy")}
            </Button>
            <Button size="sm" variant="danger-soft" onPress={() => run("delete")}>
              {t("delete")}
            </Button>
          </>
        )}
      </div>
      {editable && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-muted me-1 text-sm">{t("convert")}</span>
          {(outline ? [1, 2, 3] : [0, 1, 2, 3]).map((level) => (
            <Button
              key={level}
              size="sm"
              variant="tertiary"
              isDisabled={blocks
                .slice(first, outline ? first + 1 : end)
                .every((item) => item.level === level)}
              onPress={() => run({ convert: level }, first, outline ? first + 1 : end)}
            >
              {level ? "H" + level : t("paragraph")}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {t("unavailable")}
        </p>
      )}
    </div>
  );
}
