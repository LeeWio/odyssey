"use client";

import { useLocale } from "next-intl";
import { Suspense, use, type ReactNode } from "react";
import { ScopedMessages } from "@/components/providers/scoped-messages";

const loaders = {
  en: () => import("@/messages/editor/en.json"),
  zh: () => import("@/messages/editor/zh.json"),
};
const catalogs: Partial<
  Record<
    keyof typeof loaders,
    ReturnType<(typeof loaders)["en"]> | ReturnType<(typeof loaders)["zh"]>
  >
> = {};

function EditorMessageScope({ children }: { children: ReactNode }) {
  const locale = useLocale() === "zh" ? "zh" : "en";
  const catalog = (catalogs[locale] ??= loaders[locale]());
  return <ScopedMessages messages={use(catalog).default}>{children}</ScopedMessages>;
}

export function EditorMessages({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <EditorMessageScope>{children}</EditorMessageScope>
    </Suspense>
  );
}
