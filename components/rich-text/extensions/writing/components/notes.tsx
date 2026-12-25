import { Button, Checkbox, TextField, Label, TextArea, toast } from "@heroui/react";
import { useRichTextEditorState } from "@heroui-pro/react/rich-text-editor";
import { TextSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { notesKey, setNotes } from "../personal-notes";
import { insertReference } from "../references";

export function Notes({ editor, finish }: { editor: Editor; finish: () => void }) {
  const t = useTranslations("EditorDraft.writing");
  const [text, setText] = useState("");
  const [reference, setReference] = useState("");
  const notes =
    useRichTextEditorState(({ editor }) => notesKey.getState(editor.state), Object.is) ?? [];
  const { doc, selection } = editor.state;
  // Select-all spans the document boundaries. A note needs actual text positions.
  const from = TextSelection.findFrom(selection.$from, 1, true)?.from ?? selection.from;
  const to = TextSelection.findFrom(selection.$to, -1, true)?.to ?? selection.to;
  const quote = from < to ? doc.textBetween(from, to, " ") : "";
  return (
    <div className="grid min-w-0 gap-4">
      <TextField value={reference} onChange={setReference} maxLength={2000}>
        <Label>{t("reference")}</Label>
        <TextArea rows={2} />
      </TextField>
      <Button
        variant="secondary"
        isDisabled={!reference.trim()}
        onPress={() => {
          if (insertReference(editor, reference)) finish();
          else toast.warning(t("unavailable"));
        }}
      >
        {t("addReference")}
      </Button>
      <p className="text-muted text-sm">{t("private")}</p>
      {quote && (
        <>
          <TextField value={text} onChange={setText} maxLength={2000}>
            <Label>{t("note")}</Label>
            <TextArea rows={2} />
          </TextField>
          <Button
            isDisabled={!text.trim()}
            onPress={() => {
              setNotes(editor, [
                ...notes,
                { id: crypto.randomUUID(), from, to, quote, text: text.trim(), done: false },
              ]);
              setText("");
            }}
          >
            {t("addNote")}
          </Button>
        </>
      )}
      {notes.map((note) => (
        <section className="grid min-w-0 gap-2 text-sm wrap-anywhere" key={note.id}>
          <p className="text-muted line-clamp-2">{note.quote}</p>
          <p>{note.text}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Checkbox
              isSelected={note.done}
              onChange={(done) =>
                setNotes(
                  editor,
                  notes.map((n) => (n === note ? { ...n, done } : n))
                )
              }
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                {t("done")}
              </Checkbox.Content>
            </Checkbox>
            {note.from ? (
              <Button
                variant="tertiary"
                size="sm"
                onPress={() => {
                  editor.commands.setTextSelection({ from: note.from, to: note.to });
                  editor.commands.scrollIntoView();
                  finish();
                }}
              >
                {t("jump")}
              </Button>
            ) : quote ? (
              <Button
                size="sm"
                variant="tertiary"
                onPress={() =>
                  setNotes(
                    editor,
                    notes.map((n) => (n === note ? { ...n, from, to, quote } : n))
                  )
                }
              >
                {t("relink")}
              </Button>
            ) : (
              <span>{t("detached")}</span>
            )}
            <Button
              size="sm"
              variant="tertiary"
              onPress={() =>
                setNotes(
                  editor,
                  notes.filter((n) => n !== note)
                )
              }
            >
              {t("delete")}
            </Button>
          </div>
        </section>
      ))}
    </div>
  );
}
