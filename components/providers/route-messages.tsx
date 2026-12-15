import { getMessages } from "next-intl/server";
import type { AbstractIntlMessages } from "next-intl";
import type { ReactNode } from "react";
import { ScopedMessages } from "./scoped-messages";

const sharedNamespaces = [
  "EntryContext",
  "Auth",
  "ArticleCard",
  "Article",
  "CodeBlock",
  "Notifications",
  "Comments",
  "Moments",
  "Search",
  "Errors",
  "Theme",
  "Footer",
  "Newsletter",
  "Nav",
  "MusicPlayer",
  "ContentTranslations",
] as const;

export function pickSharedMessages(messages: AbstractIntlMessages) {
  return pickMessages(messages, sharedNamespaces);
}

export function pickMessages(messages: AbstractIntlMessages, namespaces: readonly string[]) {
  return Object.fromEntries(namespaces.map((namespace) => [namespace, messages[namespace]]));
}

export async function RouteMessages({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  const messages = pickMessages(await getMessages(), namespaces);
  return <ScopedMessages messages={messages}>{children}</ScopedMessages>;
}
