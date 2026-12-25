import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export type PersonalNote = {
  id: string;
  from: number;
  to: number;
  quote: string;
  text: string;
  done: boolean;
};
export const notesKey = new PluginKey<PersonalNote[]>("personalNotes");
export const PersonalNotes = Extension.create({
  name: "personalNotes",
  addProseMirrorPlugins() {
    return [
      new Plugin<PersonalNote[]>({
        key: notesKey,
        state: {
          init: () => [],
          apply(tr, prior) {
            const next: PersonalNote[] | undefined = tr.getMeta(notesKey);
            if (next) return next;
            if (!tr.docChanged || !prior.length) return prior;
            return prior.map((note) => {
              if (!note.from) return note;
              const from = tr.mapping.map(note.from, 1),
                to = tr.mapping.map(note.to, -1);
              if (from >= to) return { ...note, from: 0, to: 0 };
              return { ...note, from, to, quote: tr.doc.textBetween(from, to, " ") };
            });
          },
        },
        props: {
          decorations: (state) => {
            if (!this.editor.isEditable) return DecorationSet.empty;
            return DecorationSet.create(
              state.doc,
              (notesKey.getState(state) ?? [])
                .filter((n) => !n.done && n.from > 0)
                .map((note) =>
                  Decoration.inline(note.from, note.to, {
                    class: "bg-warning-soft underline decoration-warning underline-offset-4",
                  })
                )
            );
          },
        },
      }),
    ];
  },
});

export function setNotes(editor: Editor, notes: PersonalNote[]) {
  if (editor.isDestroyed || !editor.isEditable) return;
  editor.view.dispatch(editor.state.tr.setMeta(notesKey, notes).setMeta("addToHistory", false));
}

export function bindPersonalNotes(editor: Editor, key: string) {
  const { doc } = editor.state;
  try {
    const saved: PersonalNote[] = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved) && saved.length) {
      setNotes(
        editor,
        saved
          .filter(
            (n) =>
              n &&
              typeof n.id === "string" &&
              typeof n.text === "string" &&
              typeof n.quote === "string"
          )
          .map((n) =>
            Number.isInteger(n.from) &&
            Number.isInteger(n.to) &&
            n.from > 0 &&
            n.to > n.from &&
            n.to <= doc.content.size &&
            doc.textBetween(n.from, n.to, " ") === n.quote
              ? n
              : { ...n, from: 0, to: 0 }
          )
      );
    }
  } catch {
    /* Unavailable storage should not prevent editing. */
  }
  let prior = notesKey.getState(editor.state);
  let timer: number | undefined;
  let stopped = false;
  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    try {
      if (prior?.length) localStorage.setItem(key, JSON.stringify(prior));
      else localStorage.removeItem(key);
    } catch {
      /* Keep current-session notes. */
    }
  };
  const update = () => {
    const notes = notesKey.getState(editor.state);
    if (notes === prior) return;
    prior = notes;
    clearTimeout(timer);
    timer = window.setTimeout(save, 220);
  };
  editor.on("transaction", update);
  const flush = () => {
    if (timer !== undefined) save();
  };
  window.addEventListener("pagehide", flush);
  function stop() {
    if (stopped) return;
    stopped = true;
    editor.off("transaction", update);
    window.removeEventListener("pagehide", flush);
    if (timer !== undefined) save();
  }
  return {
    stop,
    finalize(destination?: string) {
      stop();
      try {
        if (destination && prior?.length) localStorage.setItem(destination, JSON.stringify(prior));
        localStorage.removeItem(key);
      } catch {
        /* Keep the old record if the new write fails. */
      }
    },
  };
}
