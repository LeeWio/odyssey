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
    setAnalysis(analyzeContentImport(editor, format, source));
  };

  const chooseImportFile = async (file: File) => {
    const extension = file.name.toLowerCase().split(".").at(-1);
    const nextFormat =
      extension === "json"
        ? "json"
        : extension === "html" || extension === "htm"
          ? "html"
          : extension === "md" || extension === "markdown"
            ? "markdown"
            : null;

    if (!nextFormat) {
      toast.danger("Choose a Markdown, HTML, or Tiptap JSON file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.danger("Files must be smaller than 2 MB.");
      return;
    }

    try {
      const nextSource = await file.text();
      setMode("import");
      setFormat(nextFormat);
      setSource(nextSource);
      setSelectedFileName(file.name);
      setAnalysis(editor ? analyzeContentImport(editor, nextFormat, nextSource) : null);
    } catch {
      setSelectedFileName(null);
      setAnalysis(null);
      toast.danger("The file could not be read. Keep the current document and try again.");
    }
  };

  const importContent = () => {
    if (!editor || !canImportContent(analysis) || !analysis?.document) return;

    try {
      if (
        !editor.commands.setContent(analysis.document, {
          emitUpdate: true,
          errorOnInvalidContent: true,
        })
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
    setIsOpen(false);
    setSource("");
    setAnalysis(null);
    setSelectedFileName(null);
    toast.success("Content imported.");
  };

  const copyExport = async () => {
    if (!exportAnalysis) return;
    try {
      await navigator.clipboard.writeText(exportAnalysis.source);
      toast.success("Export copied to clipboard.");
    } catch {
      toast.danger("Clipboard access failed. Select and copy the export manually.");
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
      toast.danger("The print window was blocked. Allow pop-ups and try again.");
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildPrintableDocument(html, documentTitle()));
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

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
            setAnalysis(null);
            setSelectedFileName(null);
          }
        }}
      >
        <Modal.Container size="lg">
          <Modal.Dialog aria-label="Import or export document content">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Content interoperability</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="gap-4">
              <Tabs
                selectedKey={mode}
                onSelectionChange={(key) => {
                  setMode(String(key) as "import" | "export");
                  setAnalysis(null);
                }}
              >
                <Tabs.ListContainer>
                  <Tabs.List aria-label="Content operation">
                    <Tabs.Tab id="import">
                      Import
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab id="export">
                      Export
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs.ListContainer>
              </Tabs>

              <Select
                aria-label="Content format"
                className="w-full sm:max-w-64"
                value={format}
                variant="secondary"
                onChange={(key) => {
                  setFormat(String(key) as ContentInteroperabilityFormat);
                  setAnalysis(null);
                }}
              >
                <Label>Format</Label>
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
                  {mode === "import" ? "Content to import" : "Export preview"}
                </Label>
                {mode === "import" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      accept=".md,.markdown,.html,.htm,.json,text/markdown,text/html,application/json"
                      aria-label="Choose a document file"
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
                      Choose file
                    </Button>
                    {selectedFileName ? (
                      <span className="text-muted text-xs">{selectedFileName}</span>
                    ) : null}
                  </div>
                ) : null}
                <TextArea
                  fullWidth
                  className="min-h-72 resize-y font-mono text-sm"
                  id="content-interoperability-source"
                  placeholder={
                    mode === "import"
                      ? `Paste ${FORMAT_OPTIONS.find((option) => option.id === format)?.label} here…`
                      : undefined
                  }
                  readOnly={mode === "export"}
                  rows={14}
                  value={mode === "import" ? source : (exportAnalysis?.source ?? "")}
                  onChange={(event) => {
                    setSource(event.target.value);
                    setSelectedFileName(null);
                    setAnalysis(null);
                  }}
                />
              </div>

              <div aria-live="polite" className="flex flex-col gap-2">
                {warnings?.map((warning, index) => (
                  <Alert
                    key={`${warning.code}-${index}`}
                    status={warning.blocking ? "danger" : "warning"}
                  >
                    <Alert.Content>
                      <Alert.Title>
                        {warning.blocking ? "Import blocked" : "Review before continuing"}
                      </Alert.Title>
                      <Alert.Description>{warning.message}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                ))}
                {mode === "import" && analysis && analysis.warnings.length === 0 && (
                  <Alert status="success">
                    <Alert.Content>
                      <Alert.Title>Ready to import</Alert.Title>
                      <Alert.Description>
                        The content passed schema and round-trip checks.
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="tertiary">
                Cancel
              </Button>
              {mode === "import" ? (
                <>
                  <Button
                    isDisabled={isReadOnly || !source.trim()}
                    variant="secondary"
                    onPress={inspectImport}
                  >
                    Check content
                  </Button>
                  <Button
                    isDisabled={isReadOnly || !canImportContent(analysis)}
                    onPress={importContent}
                  >
                    Import
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" onPress={copyExport}>
                    Copy
                  </Button>
                  <Button variant="secondary" onPress={printExport}>
                    Print / PDF
                  </Button>
                  <Button variant="secondary" onPress={downloadWordHtml}>
                    Word (.doc)
                  </Button>
                  <Button onPress={downloadExport}>Download</Button>
                </>
              )}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
