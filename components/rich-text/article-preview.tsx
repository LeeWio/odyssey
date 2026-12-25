import { Button } from "@heroui/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArticleBody } from "@/features/blog/reader/article/article-body";
import { getStoredThemeVariant } from "@/lib/theme";

export function ArticlePreview({
  content,
  title,
  summary,
}: {
  content: string;
  title?: string;
  summary?: string;
}) {
  const t = useTranslations("EditorDraft");
  const [phone, setPhone] = useState(false);
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme?.endsWith("-dark") ?? false
  );
  const mode = dark ? "dark" : "light";
  return (
    <div className="flex h-full min-w-0 flex-col gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        {(["desktop", "phone", "light", "dark"] as const).map((id, i) => {
          const selected = [!phone, phone, !dark, dark][i];
          return (
            <Button
              key={id}
              size="sm"
              variant={selected ? "secondary" : "tertiary"}
              aria-pressed={selected}
              onPress={() => (i < 2 ? setPhone(i === 1) : setDark(i === 3))}
            >
              {t(id)}
            </Button>
          );
        })}
      </div>
      <article
        aria-label={t("preview")}
        data-theme={getStoredThemeVariant() + "-" + mode}
        className={
          mode +
          " bg-background text-foreground mx-auto min-h-0 w-full flex-1 overflow-auto overscroll-contain rounded-xl px-5 py-7 " +
          (phone ? "max-w-[390px]" : "max-w-4xl")
        }
        onClickCapture={(event) => {
          if (!(event.target instanceof Element)) return;
          const link = event.target.closest("a");
          if (!link) return;
          event.preventDefault();
          const href = link.getAttribute("href");
          if (href?.startsWith("#") && href.length > 1) {
            const target = event.currentTarget.querySelector("#" + CSS.escape(href.slice(1)));
            target?.scrollIntoView({ block: "start" });
          }
        }}
      >
        {title && <h1 className="mb-4 text-3xl font-semibold wrap-anywhere">{title}</h1>}
        {summary && <p className="text-muted mb-6 wrap-anywhere">{summary}</p>}
        <ArticleBody content={content} contentType="JSON" showTableOfContents={false} />
      </article>
    </div>
  );
}
