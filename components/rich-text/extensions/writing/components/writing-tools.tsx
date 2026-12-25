import { WritingGoal } from "./writing-goal";
import { Notes } from "./notes";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { Checkbox, Button, Modal, Switch, Tabs, Tooltip, toast } from "@heroui/react";
import { Sliders } from "@/components/icons/gravity";
import type { Editor } from "@tiptap/core";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { WritingModes } from "../hooks/use-writing-modes";
import { writingStats, typographyChanges } from "../utils/text";
import { applyTypography } from "../commands/format";
import { Library } from "./library";
import { Organizer } from "./organizer";

function Overview({ editor, modes }: { editor: Editor; modes: WritingModes }) {
  const t = useTranslations("EditorDraft.writing");
  const { doc, selection } = editor.state;
  const total = useMemo(() => writingStats(doc.textBetween(0, doc.content.size, " ", " ")), [doc]);
  const selected = selection.empty
    ? null
    : writingStats(doc.textBetween(selection.from, selection.to, " ", " "));
  return (
    <div className="@container flex flex-col gap-5">
      {(["focus", "center"] as const).map((mode) => (
        <Switch
          key={mode}
          className="w-full"
          aria-label={t(mode)}
          isSelected={modes[mode]}
          onChange={mode === "focus" ? modes.setFocus : modes.setCenter}
        >
          <Switch.Content className="w-full justify-between">
            <span className="flex min-w-0 flex-col gap-1">
              <span>{t(mode)}</span>
              <span className="text-muted text-sm font-normal">{t(mode + "Hint")}</span>
            </span>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      ))}
      <div
        className="@max-[19rem]:[&>span:nth-child(4n+1)]:text-foreground grid grid-cols-3 items-center gap-x-2 gap-y-2 text-end text-sm tabular-nums @[19rem]:grid-cols-[auto_repeat(3,1fr)] @max-[19rem]:[&>span:nth-child(4n+1)]:col-span-full"
        aria-label={t("statistics")}
        role="group"
      >
        <span className="text-foreground text-start font-medium">{t("statistics")}</span>
        <span className="text-muted">{t("han")}</span>
        <span className="text-muted">{t("words")}</span>
        <span className="text-muted">{t("time")}</span>
        <span className="text-start">{t("all")}</span>
        <span>{total.han}</span>
        <span>{total.words}</span>
        <span>{t("minutes", { n: total.minutes })}</span>
        {selected && (
          <>
            <span className="text-start">{t("selected")}</span>
            <span>{selected.han}</span>
            <span>{selected.words}</span>
            <span>{t("minutes", { n: selected.minutes })}</span>
          </>
        )}
      </div>
      <p className="text-muted text-xs">{t("statsHint")}</p>
      <WritingGoal count={editor.storage.characterCount.characters()} />
    </div>
  );
}

function Polish({ editor, finish }: { editor: Editor; finish: () => void }) {
  const t = useTranslations("EditorDraft.writing");
  const [doc] = useState(() => editor.state.doc);
  const [range] = useState(() => editor.state.selection);
  const [limit, setLimit] = useState(!range.empty);
  const [ignored, setIgnored] = useState<number[]>([]);
  const changes = useMemo(
    () => typographyChanges(doc, limit ? range : undefined),
    [doc, limit, range]
  );
  const selected = changes.filter((change) => !ignored.includes(change.from));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted text-sm">{t("polishHint")}</p>
      {!range.empty && (
        <Switch
          isSelected={limit}
          onChange={(value) => {
            setLimit(value);
            setIgnored([]);
          }}
        >
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Content>{t("limit")}</Switch.Content>
        </Switch>
      )}
      {!changes.length ? (
        <p role="status">{t("clean")}</p>
      ) : (
        <>
          <div className="flex max-h-[40dvh] flex-col gap-4 overflow-y-auto overscroll-contain">
            {changes.map(({ from, before, after }) => (
              <div key={from} className="text-sm wrap-anywhere whitespace-pre-wrap">
                <Checkbox
                  isSelected={!ignored.includes(from)}
                  onChange={(v) =>
                    setIgnored((old) => (v ? old.filter((p) => p !== from) : [...old, from]))
                  }
                  aria-label={t("include") + " " + before.slice(0, 22)}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    {t("include")}
                  </Checkbox.Content>
                </Checkbox>
                <p className="text-muted">
                  <span className="me-2 font-medium">{t("before")}</span>
                  {before}
                </p>
                <p>
                  <span className="text-success me-2 font-medium">{t("after")}</span>
                  {after}
                </p>
              </div>
            ))}
          </div>
          <Button
            isDisabled={!selected.length}
            onPress={() => {
              if (applyTypography(editor, doc, selected)) finish();
              else toast.warning(t("unavailable"));
            }}
          >
            {t("apply", { n: selected.length })}
          </Button>
        </>
      )}
    </div>
  );
}

export function WritingTools({ modes }: { modes: WritingModes }) {
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const t = useTranslations("EditorDraft.writing");
  const [open, setOpen] = useState(false);
  if (!editor || isReadOnly) return null;
  const finish = () => {
    setOpen(false);
    requestAnimationFrame(() => {
      if (!editor.isDestroyed && editor.isEditable)
        editor.commands.focus(undefined, { scrollIntoView: false });
    });
  };
  return (
    <>
      <Tooltip>
        <Button
          className="shrink-0"
          size="sm"
          variant={modes.focus || modes.center ? "secondary" : "tertiary"}
          isIconOnly
          aria-label={t("title")}
          isDisabled={isDisabled}
          onPress={() => setOpen(true)}
        >
          <Sliders aria-hidden className="size-4" />
        </Button>
        <Tooltip.Content>{t("title")}</Tooltip.Content>
      </Tooltip>
      <Modal>
        <Modal.Backdrop
          isOpen={open && !isDisabled}
          onOpenChange={(value) => {
            if (!value) finish();
          }}
        >
          <Modal.Container size="lg">
            <Modal.Dialog aria-label={t("title")}>
              <Modal.CloseTrigger aria-label={t("close")} />
              <Modal.Header>
                <Modal.Heading>{t("title")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="min-w-0">
                {open && !isDisabled && (
                  <Tabs className="min-w-0 gap-5" defaultSelectedKey="overview">
                    <Tabs.ListContainer>
                      <Tabs.List aria-label={t("title")}>
                        {["overview", "outline", "blocks", "library", "polish", "notes"].map(
                          (id) => (
                            <Tabs.Tab key={id} id={id}>
                              {t(id)}
                              <Tabs.Indicator />
                            </Tabs.Tab>
                          )
                        )}
                      </Tabs.List>
                    </Tabs.ListContainer>
                    <Tabs.Panel id="overview">
                      <Overview editor={editor} modes={modes} />
                    </Tabs.Panel>
                    <Tabs.Panel id="outline">
                      <Organizer editor={editor} outline finish={finish} />
                    </Tabs.Panel>
                    <Tabs.Panel id="blocks">
                      <Organizer editor={editor} outline={false} finish={finish} />
                    </Tabs.Panel>
                    <Tabs.Panel id="library">
                      <Library editor={editor} finish={finish} />
                    </Tabs.Panel>
                    <Tabs.Panel id="notes">
                      <Notes editor={editor} finish={finish} />
                    </Tabs.Panel>
                    <Tabs.Panel id="polish">
                      <Polish editor={editor} finish={finish} />
                    </Tabs.Panel>
                  </Tabs>
                )}
              </Modal.Body>
              <Modal.Footer>
                <Button variant="secondary" onPress={finish}>
                  {t("back")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
