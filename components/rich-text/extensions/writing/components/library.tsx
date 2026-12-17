import { Button, Input, TextField, Label, toast } from "@heroui/react";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useAppSelector } from "@/lib/hooks";
import { selectCurrentUser } from "@/lib/features/auth";
import {
  capture,
  readSnippets,
  storeSnippets,
  type Snippet,
  makeTemplate,
  templateNames,
  insertWritingContent,
} from "../utils/library";

export function Library({ editor, finish }: { editor: Editor; finish: () => void }) {
  const t = useTranslations("EditorDraft.writing");
  const user = useAppSelector(selectCurrentUser);
  const [items, setItems] = useState(() => readSnippets(user));
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  const [content] = useState(() => capture(editor));
  const [target] = useState(() => editor.state);
  const { from } = target.selection;
  function save(next: Snippet[]) {
    if (!storeSnippets(user, next)) {
      toast.danger(t("storageError"));
      return;
    }
    setItems(next);
    setName("");
    toast.success(t("saved"));
  }
  function insert(item: Snippet) {
    if (
      editor.state.doc !== target.doc ||
      !insertWritingContent(editor, { from, to: from }, item.content)
    ) {
      setError(true);
      return;
    }
    finish();
  }
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{t("templates")}</h3>
      <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-2">
        {templateNames.map((id) => (
          <Button
            size="sm"
            fullWidth
            variant="secondary"
            key={id}
            onPress={() => insert({ name: id, content: makeTemplate(t(id + "Sections")) })}
          >
            {t(id)}
          </Button>
        ))}
      </div>
      <h3 className="mt-2 font-medium">{t("snippets")}</h3>
      <p className="text-muted text-sm">{t("snippetHint")}</p>
      {content ? (
        <div className="flex flex-wrap items-end gap-2">
          <TextField className="min-w-32 flex-1" value={name} onChange={setName} maxLength={48}>
            <Label>{t("name")}</Label>
            <Input />
          </TextField>
          <Button
            isDisabled={!name.trim() || items.some((item) => item.name === name.trim())}
            onPress={() =>
              save([
                ...readSnippets(user).filter((item) => item.name !== name.trim()),
                { name: name.trim(), content },
              ])
            }
          >
            {t("save")}
          </Button>
        </div>
      ) : (
        <p className="text-muted text-sm">{t("selectText")}</p>
      )}
      {items.map((item) => (
        <div key={item.name} className="flex items-center gap-2">
          <Button
            size="sm"
            variant="tertiary"
            className="min-w-0 flex-1 justify-start"
            onPress={() => insert(item)}
          >
            <span className="truncate">{item.name}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("remove", { name: item.name })}
            onPress={() => save(readSnippets(user).filter((i) => i.name !== item.name))}
          >
            {t("delete")}
          </Button>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {t("insertError")}
        </p>
      )}
    </div>
  );
}
