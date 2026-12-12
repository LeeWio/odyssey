import { getRequestConfig } from "next-intl/server";
import { getRequestLocale } from "@/lib/i18n/request-locale";

export default getRequestConfig(async () => {
  const locale = await getRequestLocale();

  const [main, editor] = await Promise.all([
    import(`../messages/${locale}.json`),
    locale === "zh" ? import("@/messages/editor/zh.json") : import("@/messages/editor/en.json"),
  ]);

  return {
    locale,
    messages: { ...main.default, ...editor.default },
    timeZone: "UTC",
  };
});
