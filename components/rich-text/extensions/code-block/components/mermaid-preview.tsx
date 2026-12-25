"use client";

import { Alert } from "@heroui/react";
import { useTheme } from "next-themes";
import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";

type MermaidPreviewProps = {
  code: string;
};

let mermaidModule: Promise<typeof import("mermaid")> | undefined;

function loadMermaid() {
  return (mermaidModule ??= import("mermaid"));
}

export function MermaidPreview({ code }: MermaidPreviewProps) {
  const t = useTranslations("CodeBlock");
  const { resolvedTheme } = useTheme();
  const id = useId().replace(/:/g, "");
  const [result, setResult] = useState<{ key: string; svg?: string; error?: boolean }>();
  const source = code.trim();
  const theme = resolvedTheme === "dark" ? "dark" : "base";
  const renderKey = `${theme}\0${source}`;

  useEffect(() => {
    let active = true;
    if (!source) return;

    void loadMermaid()
      .then(({ createMermaid }) => {
        const mermaid = createMermaid();
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme,
        });
        return mermaid.render(`mermaid-${id}`, source);
      })
      .then(({ svg: rendered }) => {
        if (active) setResult({ key: renderKey, svg: rendered });
      })
      .catch(() => {
        if (active) setResult({ key: renderKey, error: true });
      });

    return () => {
      active = false;
    };
  }, [id, renderKey, source, theme]);

  const svg = result?.key === renderKey ? result.svg : "";
  const error = result?.key === renderKey && result.error;

  return (
    <div
      aria-label={t("preview")}
      className="border-border/70 bg-background/70 flex min-h-48 min-w-0 items-center justify-center overflow-auto rounded-xl border p-4 dark:bg-black/10"
      data-mermaid-preview=""
      contentEditable={false}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {error ? (
        <Alert status="danger" className="max-w-xl">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t("previewError")}</Alert.Title>
            <Alert.Description>{t("previewErrorHint")}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : svg ? (
        <div
          className="max-w-full [&>svg]:h-auto [&>svg]:max-h-[min(34rem,65dvh)] [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <span className="text-muted text-sm">{t("previewLoading")}</span>
      )}
    </div>
  );
}
