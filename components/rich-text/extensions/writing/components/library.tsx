import { Checkbox, Button, Input, TextField, Label, toast } from "@heroui/react";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useState, useRef } from "react";
import { useAppSelector } from "@/lib/hooks";
import { selectCurrentUser } from "@/lib/features/auth";
import {
  mergeSnippets,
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
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [starred, setStarred] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const filtered = items.filter(
    (i) =>
      (!starred || i.favorite) &&
      [i.name, i.category].join(" ").toLowerCase().includes(query.trim().toLowerCase())
  );
  const [error, setError] = useState(false);
  const [whole, setWhole] = useState(false);
  const [selection] = useState(() => capture(editor));
  const [documentContent] = useState(() => capture(editor, true));
  const content = whole ? documentContent : selection;
  const [target] = useState(() => editor.state);
  const { from } = target.selection;
  function save(next: Snippet[], message = t("saved")) {
    if (!storeSnippets(user, next)) {
      toast.danger(t("storageError"));
      return;
    }
    setItems(next);
    setName("");
    toast.success(message);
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
      {documentContent && (
        <Checkbox isSelected={whole} onChange={setWhole}>
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            {t("templateSave")}
          </Checkbox.Content>
        </Checkbox>
      )}
      {whole && <p className="text-muted text-sm">{t("templateHint")}</p>}
      {content ? (
        <div className="flex flex-wrap items-end gap-2">
          <TextField className="min-w-32 flex-1" value={name} onChange={setName} maxLength={48}>
            <Label>{t(whole ? "templateName" : "name")}</Label>
            <Input />
          </TextField>
          <TextField
            className="min-w-28 flex-1"
            value={category}
            onChange={setCategory}
            maxLength={32}
          >
            <Label>{t("group")}</Label>
            <Input />
          </TextField>
          <Button
            isDisabled={!name.trim() || items.some((item) => item.name === name.trim())}
            onPress={() =>
              save([
                ...readSnippets(user).filter((item) => item.name !== name.trim()),
                { name: name.trim(), category: category.trim(), template: whole, content },
              ])
            }
          >
            {t("save")}
          </Button>
        </div>
      ) : (
        <p className="text-muted text-sm">{t("selectText")}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          hidden
          ref={input}
          accept=".json"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              if (file.size > 2 * 1024 * 1024) throw new Error();
              const source = await file.text();
              if (editor.isDestroyed || !editor.isEditable) return;
              const prior = readSnippets(user),
                next = mergeSnippets(editor, prior, source);
              save(next, t("merge", { n: next.length - prior.length }));
            } catch {
              toast.warning(t("badFile"));
            }
          }}
        />
        <Button size="sm" variant="tertiary" onPress={() => input.current?.click()}>
          {t("import")}
        </Button>
        <Button
          size="sm"
          variant="tertiary"
          isDisabled={!items.length}
          onPress={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(items)], { type: "application/json" })
            );
            a.download = "odyssey-snippets.json";
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          {t("export")}
        </Button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <TextField className="min-w-28 flex-1" value={query} onChange={setQuery}>
            <Label>{t("search")}</Label>
            <Input />
          </TextField>
          <Checkbox isSelected={starred} onChange={setStarred}>
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              {t("starred")}
            </Checkbox.Content>
          </Checkbox>
        </div>
      )}
      {filtered.map((item) => (
        <div key={item.name} className="flex items-center gap-2">
          <Button
            size="sm"
            variant="tertiary"
            className="min-w-0 flex-1 justify-start"
            onPress={() => insert(item)}
          >
            <span className="truncate">
              {item.template ? t("template") + " · " : ""}
              {item.name}
            </span>
          </Button>
          {item.category && (
            <span className="text-muted max-w-24 truncate text-xs">{item.category}</span>
          )}
          <Button
            size="sm"
            variant={item.favorite ? "secondary" : "tertiary"}
            aria-pressed={!!item.favorite}
            aria-label={t("star") + " " + item.name}
            onPress={() =>
              save(
                readSnippets(user).map((i) =>
                  i.name === item.name ? { ...i, favorite: !i.favorite } : i
                )
              )
            }
          >
            {t("star")}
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
