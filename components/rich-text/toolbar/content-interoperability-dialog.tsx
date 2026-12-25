"use client";

import { useTranslations } from "next-intl";

import {
  Alert,
  Button,
  Label,
  ListBox,
  Modal,
  Select,
  Tabs,
  TextArea,
  Tooltip,
  toast,
} from "@heroui/react";
import { useRichTextEditor } from "@heroui-pro/react/rich-text-editor";
import { ArrowUpArrowDown } from "@/components/icons/gravity";
import { closeHistory } from "@tiptap/pm/history";
import type { Node } from "@tiptap/pm/model";
import { useMemo, useRef, useState } from "react";

import {
  analyzeContentExport,
  analyzeContentImport,
  canImportContent,
  type ContentImportAnalysis,
  type ContentInteroperabilityFormat,
} from "../utils/content-interoperability";
import { buildPrintableDocument, buildWordDocument } from "../utils/document-export";

const FORMAT_OPTIONS: Array<{
  id: ContentInteroperabilityFormat;
  label: string;
  extension: string;
}> = [
  { id: "markdown", label: "Markdown", extension: "md" },
  { id: "html", label: "HTML", extension: "html" },
  { id: "json", label: "Tiptap JSON", extension: "json" },
];

export function ContentInteroperabilityDialog() {
  const t = useTranslations("EditorDraft.toolbar");
  const l = useTranslations("EditorDraft.transfer");
  const [notice, setNotice] = useState<"docx" | "loss" | null>(null);
  const request = useRef(0);
  const original = useRef<Node | null>(null);
  const { editor, isDisabled, isReadOnly } = useRichTextEditor();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"import" | "export">("import");
  const [format, setFormat] = useState<ContentInteroperabilityFormat>("markdown");
  const [source, setSource] = useState("");
  const [analysis, setAnalysis] = useState<ContentImportAnalysis | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportAnalysis = useMemo(
    () => (isOpen && mode === "export" && editor ? analyzeContentExport(editor, format) : null),
    [editor, format, isOpen, mode]
  );
  const warnings = mode === "import" ? analysis?.warnings : exportAnalysis?.warnings;

  const inspectImport = () => {
    if (!editor || !source.trim()) return;
    original.current = editor.state.doc;
    setAnalysis(analyzeContentImport(editor, format, source));
  };

  const chooseImportFile = async (file: File) => {
    const token = ++request.current;
    if (!editor || !editor.isEditable) return;
    const doc = editor.state.doc;
    setAnalysis(null);
    const extension = file.name.toLowerCase().split(".").at(-1);
    const nextFormat =
      extension === "json" || extension === "docx"
        ? "json"
        : extension === "html" || extension === "htm"
          ? "html"
          : extension === "md" || extension === "markdown"
            ? "markdown"
            : null;

    if (!nextFormat) {
      toast.danger(l("unsupported"));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.danger(l("size"));
      return;
    }

    try {
      const word = extension === "docx";
      const nextSource = word
        ? JSON.stringify(
            (await import("../utils/docx")).importDocx(new Uint8Array(await file.arrayBuffer())),
            null,
            2
          )
        : await file.text();
      if (request.current !== token || editor.isDestroyed || !editor.isEditable) return;
      original.current = doc;
      setNotice(word ? "docx" : null);
      setMode("import");
      setFormat(nextFormat);
      setSource(nextSource);
      setSelectedFileName(file.name);
      setAnalysis(editor ? analyzeContentImport(editor, nextFormat, nextSource) : null);
    } catch {
      if (request.current !== token || editor.isDestroyed) return;
      setSelectedFileName(null);
      setAnalysis(null);
      toast.danger(l("failed"));
    }
  };

  const importContent = () => {
    if (
      !editor ||
      !editor.isEditable ||
      isDisabled ||
      isReadOnly ||
      !canImportContent(analysis) ||
      !analysis?.document
    )
      return;

    if (editor.state.doc !== original.current) {
      setAnalysis(null);
      toast.warning(l("stale"));
      return;
    }
    try {
      if (
        !editor
          .chain()
          .command(({ tr }) => {
            closeHistory(tr);
            return true;
          })
          .setContent(analysis.document, {
            emitUpdate: true,
            errorOnInvalidContent: true,
          })
          .run()
      )
        throw new Error("The editor could not replace the document.");
    } catch (error) {
      setAnalysis({
        ...analysis,
        document: null,
        warnings: [
          {
            code: "invalid-content",
            blocking: true,
            message: error instanceof Error ? error.message : "The document could not be imported.",
          },
        ],
      });
      return;
    }
    request.current++;
    setNotice(null);
    setIsOpen(false);
    setSource("");
    setAnalysis(null);
    setSelectedFileName(null);
    toast.success(l("success"));
  };

  const copyExport = async () => {
    if (!exportAnalysis) return;
    try {
      await navigator.clipboard.writeText(exportAnalysis.source);
      toast.success(l("copied"));
    } catch {
      toast.danger(l("copyFail"));
    }
  };

  const downloadExport = () => {
    if (!exportAnalysis) return;
    const selectedFormat = FORMAT_OPTIONS.find((option) => option.id === format)!;
    const mimeType =
      format === "json" ? "application/json" : format === "html" ? "text/html" : "text/markdown";
    const url = URL.createObjectURL(
      new Blob([exportAnalysis.source], { type: `${mimeType};charset=utf-8` })
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `odyssey-content.${selectedFormat.extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const documentTitle = () => {
    const heading = editor?.getJSON().content?.find((node) => node.type === "heading");
    const text =
      heading?.content
        ?.map((node) => ("text" in node && typeof node.text === "string" ? node.text : ""))
        .join("") ?? "";
    return text.trim() || "Odyssey document";
  };

  const printExport = () => {
    if (!editor) return;
    const { source: html } = analyzeContentExport(editor, "html");
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.danger(l("popups"));
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildPrintableDocument(html, documentTitle()));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  async function downloadDocx() {
    if (!editor) return;
    const doc = editor.getJSON();
    try {
      const { exportDocx } = await import("../utils/docx");
      if (editor.isDestroyed) return;
      const bytes = new Uint8Array(exportDocx(doc));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([bytes], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        })
      );
      a.download = "odyssey-content.docx";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.danger(l("invalid"));
    }
  }

  const downloadWordHtml = () => {
    if (!editor) return;
    const { source: html } = analyzeContentExport(editor, "html");
    const documentHtml = buildWordDocument(html, documentTitle());
    const url = URL.createObjectURL(new Blob([documentHtml], { type: "application/msword" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "odyssey-content.doc";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal>
      <Tooltip>
        <Button
          isIconOnly
          aria-label={t("transfer")}
          isDisabled={!editor || isDisabled}
          size="sm"
          variant="ghost"
          onPress={() => setIsOpen(true)}
        >
          <ArrowUpArrowDown aria-hidden="true" className="size-4" />
        </Button>
        <Tooltip.Content>{t("transfer")}</Tooltip.Content>
      </Tooltip>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={(nextIsOpen) => {
          setIsOpen(nextIsOpen);
          if (!nextIsOpen) {
            request.current++;
            setAnalysis(null);
            setSelectedFileName(null);
          }
        }}
      >
        <Modal.Container size="lg">
          <Modal.Dialog aria-label={l("title")}>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{l("heading")}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="gap-4">
              <Tabs
                selectedKey={mode}
                onSelectionChange={(key) => {
                  request.current++;
                  setNotice(null);
                  setSource("");
                  setSelectedFileName(null);
                  setMode(String(key) as "import" | "export");
                  setAnalysis(null);
                }}
              >
                <Tabs.ListContainer>
                  <Tabs.List aria-label={l("op")}>
                    <Tabs.Tab id="import">
                      {l("import")}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab id="export">
                      {l("export")}
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs.ListContainer>
              </Tabs>

              <Select
                aria-label={l("format")}
                className="w-full sm:max-w-64"
                value={format}
                variant="secondary"
                onChange={(key) => {
                  request.current++;
                  setFormat(String(key) as ContentInteroperabilityFormat);
                  setAnalysis(null);
                }}
              >
                <Label>{l("format")}</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {FORMAT_OPTIONS.map((option) => (
                      <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                        {option.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="content-interoperability-source">
                  {mode === "import" ? l("source") : l("preview")}
                </Label>
                {mode === "import" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      accept=".docx,.md,.markdown,.html,.htm,.json,text/markdown,text/html,application/json"
                      aria-label={l("file")}
                      className="sr-only"
                      type="file"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void chooseImportFile(file);
                      }}
                    />
                    <Button
                      isDisabled={isReadOnly}
                      size="sm"
                      variant="secondary"
                      onPress={() => fileInputRef.current?.click()}
                    >
                      {l("choose")}
                    </Button>
                    {format === "markdown" && (
                      <Button
                        variant="tertiary"
                        size="sm"
                        isDisabled={isReadOnly || !!source}
                        onPress={() => {
                          if (!editor) return;
                          request.current++;
                          setSource(analyzeContentExport(editor, "markdown").source);
                          setNotice("loss");
                          setAnalysis(null);
                          setSelectedFileName(null);
                        }}
                      >
                        {l("markdown")}
                      </Button>
                    )}
                    {selectedFileName ? (
                      <span className="text-muted text-xs">{selectedFileName}</span>
                    ) : null}
                  </div>
                ) : null}
                <TextArea
                  fullWidth
                  className="min-h-72 resize-y"
                  id="content-interoperability-source"
                  placeholder={
                    mode === "import"
                      ? l("paste", {
                          format: FORMAT_OPTIONS.find((option) => option.id === format)!.label,
                        })
                      : undefined
                  }
                  readOnly={mode === "export"}
                  rows={14}
                  value={mode === "import" ? source : (exportAnalysis?.source ?? "")}
                  onChange={(event) => {
                    request.current++;
                    setSource(event.target.value);
                    setSelectedFileName(null);
                    setAnalysis(null);
                  }}
                />
              </div>

              <div aria-live="polite" className="flex flex-col gap-2">
                {(mode === "export" || notice) && (
                  <p className="text-muted text-sm">{l(mode === "export" ? "docx" : notice!)}</p>
                )}
                {warnings?.map((warning, index) => (
                  <Alert
                    key={`${warning.code}-${index}`}
                    status={warning.blocking ? "danger" : "warning"}
                  >
                    <Alert.Content>
                      <Alert.Title>{warning.blocking ? l("blocked") : l("review")}</Alert.Title>
                      <Alert.Description>
                        {warning.code === "round-trip-change" ? l("roundTrip") : warning.message}
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                ))}
                {mode === "import" && analysis && analysis.warnings.length === 0 && (
                  <Alert status="success">
                    <Alert.Content>
                      <Alert.Title>{l("ready")}</Alert.Title>
                      <Alert.Description>{l("valid")}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}
              </div>
            </Modal.Body>
            <Modal.Footer className="flex-wrap">
              <Button slot="close" variant="tertiary">
                {l("cancel")}
              </Button>
              {mode === "import" ? (
                <>
                  <Button
                    isDisabled={isReadOnly || !source.trim()}
                    variant="secondary"
                    onPress={inspectImport}
                  >
                    {l("check")}
                  </Button>
                  <Button
                    isDisabled={isReadOnly || !canImportContent(analysis)}
                    onPress={importContent}
                  >
                    {l("import")}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" onPress={copyExport}>
                    {l("copy")}
                  </Button>
                  <Button variant="secondary" onPress={printExport}>
                    {l("print")}
                  </Button>
                  <Button variant="secondary" onPress={downloadWordHtml}>
                    Word (.doc)
                  </Button>
                  <Button variant="secondary" onPress={downloadDocx}>
                    Word (.docx)
                  </Button>
                  <Button onPress={downloadExport}>{l("download")}</Button>
                </>
              )}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
